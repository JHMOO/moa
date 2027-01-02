import AsyncStorage from '@react-native-async-storage/async-storage';

import { MoaHealth } from '../../modules/moa-health';
import { addDays, toDateKey, todayKey } from '../utils/date';
import {
  popTypedSample,
  pruneSamples,
  pushSample,
  sampleKey,
  type HealthWritePlan,
  type SampleMap,
} from '../utils/healthSamples';
import type { HealthSyncType } from '../utils/healthSync';
import { isHealthUsable } from './health';

/**
 * 설정 › 건강 앱 연동 — 체크할 때 건강 앱에 기록 보내기 (iOS). 물 · 카페인 · 마음챙김.
 *
 * - 쓴 샘플 id 는 `날짜#루틴id@항목 → [uuid]` 로 AsyncStorage 에 남긴다 (오늘·어제 것만).
 * - 쓰기·지우기는 한 줄로 차례대로 돈다 — 빠르게 체크했다가 풀어도
 *   '쓰기'가 끝난 뒤에 '지우기'가 돌아 방금 쓴 샘플을 지운다.
 * - 실패해도 체크는 그대로다 (기다리지 않고, 로그만 남긴다). 안드로이드에서는 아무것도 안 한다.
 */

const SAMPLES_KEY = 'moa.healthWriteSamples.v1';

let queue: Promise<void> = Promise.resolve();
/** 이번 실행에서 쓰기 권한을 이미 물어본 항목 */
const authorizationAsked = new Set<HealthSyncType>();

async function loadSamples(): Promise<SampleMap> {
  try {
    const raw = await AsyncStorage.getItem(SAMPLES_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return {};
    return parsed as SampleMap;
  } catch {
    return {};
  }
}

async function saveSamples(map: SampleMap): Promise<void> {
  const now = new Date();
  const pruned = pruneSamples(map, todayKey(now), toDateKey(addDays(now, -1)));
  await AsyncStorage.setItem(SAMPLES_KEY, JSON.stringify(pruned));
}

/**
 * 켠 항목의 쓰기 권한 창을 띄운다 (이미 답했으면 바로 끝난다). "ok" 또는 실패 이유.
 * 설정에서 스위치를 켤 때 그 항목(들)만 묻는다.
 */
export async function requestHealthWriteAccessDetail(
  types: readonly HealthSyncType[],
): Promise<string> {
  if (!isHealthUsable() || !MoaHealth) return '건강 앱 연동이 들어 있지 않은 빌드예요';
  if (!MoaHealth.requestWriteAuthorization) return '이 빌드는 건강 앱에 쓸 수 없어요';
  if (types.length === 0) return 'ok';
  try {
    const result = await MoaHealth.requestWriteAuthorization([...types]);
    if (result === 'ok') types.forEach((type) => authorizationAsked.add(type));
    return result;
  } catch (cause) {
    return cause instanceof Error ? cause.message : String(cause);
  }
}

async function saveOne(type: HealthSyncType, amount: number, at: Date): Promise<string> {
  const native = MoaHealth;
  if (!native) return '';
  if (type === 'mindful') {
    return native.saveMindful ? native.saveMindful(amount, at.toISOString()) : '';
  }
  return native.saveQuantity ? native.saveQuantity(type, amount, at.toISOString()) : '';
}

async function runPlans(plans: readonly HealthWritePlan[], at: Date): Promise<void> {
  const native = MoaHealth;
  if (!native?.deleteSample || !native.requestWriteAuthorization) return;
  // 한 번도 묻지 않은 항목이 있으면 먼저 묻는다 (이미 답했으면 창 없이 끝난다)
  const unasked = [...new Set(plans.map((plan) => plan.type))].filter(
    (type) => !authorizationAsked.has(type),
  );
  if (unasked.length > 0) {
    unasked.forEach((type) => authorizationAsked.add(type));
    await native.requestWriteAuthorization(unasked).catch(() => 'error');
  }
  let map = await loadSamples();
  for (const plan of plans) {
    if (plan.delta > 0) {
      const key = sampleKey(plan.dateKey, plan.routineId, plan.type);
      for (let i = 0; i < plan.delta; i += 1) {
        try {
          const uuid = await saveOne(plan.type, plan.amount, at);
          if (uuid) map = pushSample(map, key, uuid);
          else console.warn(`[health] ${plan.type} 기록을 건강 앱에 쓰지 못했어요`);
        } catch (cause) {
          console.warn(`[health] ${plan.type} 기록 쓰기 실패`, cause);
        }
      }
    } else {
      for (let i = 0; i < -plan.delta; i += 1) {
        const popped = popTypedSample(map, plan.dateKey, plan.routineId, plan.type);
        map = popped.map;
        if (!popped.uuid) break; // 이 루틴이 그날 그 항목에 쓴 기록이 더 없다
        try {
          await native.deleteSample(popped.uuid);
        } catch (cause) {
          console.warn(`[health] ${plan.type} 기록 지우기 실패`, cause);
        }
      }
    }
  }
  await saveSamples(map);
}

/** 계획을 줄 세워 건강 앱에 반영한다 — 기다리지 않는다 */
export function queueHealthWrites(plans: readonly HealthWritePlan[], at: Date = new Date()): void {
  if (plans.length === 0 || !isHealthUsable()) return;
  queue = queue
    .then(() => runPlans(plans, at))
    .catch((cause) => {
      console.warn('[health] 건강 앱 기록 반영 실패', cause);
    });
}

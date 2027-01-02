import AsyncStorage from '@react-native-async-storage/async-storage';

import { MoaHealth } from '../../modules/moa-health';
import { addDays, toDateKey, todayKey } from '../utils/date';
import {
  popSample,
  pruneSamples,
  pushSample,
  type HealthWritePlan,
  type SampleMap,
} from '../utils/healthSamples';
import { completionKey } from '../utils/week';
import { isHealthUsable } from './health';

/**
 * 체크할 때 건강 앱에 물 기록 (iOS).
 *
 * - 쓴 샘플 id 는 `날짜#루틴id → [uuid]` 로 AsyncStorage 에 남긴다 (오늘·어제 것만).
 * - 쓰기·지우기는 한 줄로 차례대로 돈다 — 빠르게 체크했다가 풀어도
 *   '쓰기'가 끝난 뒤에 '지우기'가 돌아 방금 쓴 샘플을 지운다.
 * - 실패해도 체크는 그대로다 (기다리지 않고, 로그만 남긴다). 안드로이드에서는 아무것도 안 한다.
 */

const SAMPLES_KEY = 'moa.healthWriteSamples.v1';

let queue: Promise<void> = Promise.resolve();
let authorizationAsked = false;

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

/** 물 쓰기 권한 창을 띄운다 (이미 답했으면 바로 끝난다). "ok" 또는 실패 이유 */
export async function requestHealthWriteAccessDetail(): Promise<string> {
  if (!isHealthUsable() || !MoaHealth) return '건강 앱 연동이 들어 있지 않은 빌드예요';
  if (!MoaHealth.requestWriteAuthorization) return '이 빌드는 건강 앱에 쓸 수 없어요';
  try {
    return await MoaHealth.requestWriteAuthorization();
  } catch (cause) {
    return cause instanceof Error ? cause.message : String(cause);
  }
}

async function runPlans(plans: readonly HealthWritePlan[], at: Date): Promise<void> {
  const native = MoaHealth;
  if (!native?.saveWater || !native.deleteSample) return;
  if (!authorizationAsked && native.requestWriteAuthorization) {
    // 한 번도 답하지 않았을 때만 창이 뜬다 (백업으로 옮겨 온 루틴 등)
    authorizationAsked = true;
    await native.requestWriteAuthorization().catch(() => 'error');
  }
  let map = await loadSamples();
  for (const plan of plans) {
    const key = completionKey(plan.dateKey, plan.routineId);
    if (plan.delta > 0) {
      for (let i = 0; i < plan.delta; i += 1) {
        try {
          const uuid = await native.saveWater(plan.amountMl, at.toISOString());
          if (uuid) map = pushSample(map, key, uuid);
          else console.warn('[health] 물 기록을 건강 앱에 쓰지 못했어요');
        } catch (cause) {
          console.warn('[health] 물 기록 쓰기 실패', cause);
        }
      }
    } else {
      for (let i = 0; i < -plan.delta; i += 1) {
        const popped = popSample(map, key);
        map = popped.map;
        if (!popped.uuid) break; // 이 루틴이 그날 쓴 기록이 더 없다
        try {
          await native.deleteSample(popped.uuid);
        } catch (cause) {
          console.warn('[health] 물 기록 지우기 실패', cause);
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
      console.warn('[health] 물 기록 반영 실패', cause);
    });
}

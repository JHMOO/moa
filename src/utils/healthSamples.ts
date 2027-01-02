import type { CompletionLog, CountLog, Routine } from '../models/types';
import { hasTarget } from './targets';
import { completionKey } from './week';

/**
 * 체크할 때 건강 앱에 물을 기록하는 루틴 — 무엇을 몇 번 쓰고 지울지 정하는 순수 함수.
 *
 * 한 루틴의 그날 '기록 단위'는
 *   - 횟수 세기 루틴: 그날 횟수
 *   - 한 번 체크 루틴: 완료면 1, 아니면 0
 * 이다. 바뀌기 전과 뒤의 차이만큼 물 샘플을 쓰고(+) 지운다(−).
 * 쓴 샘플의 id 는 `날짜#루틴id` → [uuid...] 맵에 남겨, 지울 때는 그날 그 루틴이 쓴 마지막 것부터 지운다.
 */

export type SampleMap = Record<string, string[]>;

export interface HealthWritePlan {
  routineId: string;
  dateKey: string;
  amountMl: number;
  /** +면 그만큼 쓰고, −면 그만큼 지운다 */
  delta: number;
}

interface StateLike {
  routines: readonly Routine[];
  completions: CompletionLog;
  counts?: CountLog;
}

/** 한 번에 쓰거나 지울 최대 개수 — 기록 시트에서 횟수를 크게 바꿔도 건강 앱이 넘치지 않게 */
export const MAX_SAMPLES_PER_CHANGE = 20;

export function healthWriteUnits(
  routine: Routine,
  completions: CompletionLog,
  counts: CountLog | undefined,
  dateKey: string,
): number {
  const key = completionKey(dateKey, routine.id);
  if (hasTarget(routine)) return counts?.[key] ?? 0;
  return completions[key] !== undefined ? 1 : 0;
}

/**
 * 바뀌기 전·뒤 상태를 비교해 그날(`dateKey`) 건강 앱에 쓸·지울 물 샘플 계획을 만든다.
 * 물 기록을 켠 루틴만 본다. 지난 날짜 고치기는 부르는 쪽에서 오늘 날짜만 넘겨 건너뛴다.
 */
export function planHealthWrites(
  prev: StateLike,
  next: StateLike,
  dateKey: string,
): HealthWritePlan[] {
  const plans: HealthWritePlan[] = [];
  for (const routine of next.routines) {
    const write = routine.healthWrite;
    if (!write || write.type !== 'water') continue;
    // 같은 루틴이 물 합계로 자동 완료도 하면 쓰지 않는다 — 제가 쓴 물로 제가 체크되는 고리를 막는다
    if (routine.health?.metric === 'water') continue;
    const before = prev.routines.find((item) => item.id === routine.id) ?? routine;
    const delta =
      healthWriteUnits(routine, next.completions, next.counts, dateKey) -
      healthWriteUnits(before, prev.completions, prev.counts, dateKey);
    if (delta === 0) continue;
    plans.push({
      routineId: routine.id,
      dateKey,
      amountMl: write.amountMl,
      delta: Math.max(-MAX_SAMPLES_PER_CHANGE, Math.min(MAX_SAMPLES_PER_CHANGE, delta)),
    });
  }
  return plans;
}

export function pushSample(map: SampleMap, key: string, uuid: string): SampleMap {
  return { ...map, [key]: [...(map[key] ?? []), uuid] };
}

/** 그날 그 루틴이 쓴 마지막 샘플을 꺼낸다 */
export function popSample(map: SampleMap, key: string): { map: SampleMap; uuid?: string } {
  const list = map[key];
  if (!list || list.length === 0) return { map };
  const uuid = list[list.length - 1];
  const next = { ...map };
  if (list.length === 1) delete next[key];
  else next[key] = list.slice(0, -1);
  return { map: next, uuid };
}

/** 오래된 날(기본: 오늘·어제만 남긴다)의 기록은 버린다 — 지난 날은 지우지 않으므로 */
export function pruneSamples(map: SampleMap, todayKey: string, yesterdayKey: string): SampleMap {
  const next: SampleMap = {};
  for (const [key, list] of Object.entries(map)) {
    const day = key.slice(0, 10);
    if ((day === todayKey || day === yesterdayKey) && Array.isArray(list) && list.length > 0) {
      next[key] = list.filter((item) => typeof item === 'string');
    }
  }
  return next;
}

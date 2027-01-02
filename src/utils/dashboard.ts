import type { CompletionLog, CountLog, ISODateKey, Routine } from '../models/types';
import { addDays, fromDateKey, toDateKey, weekdayIndex } from './date';
import type { PeriodStat } from './periods';
import type { MonthBucket } from './stats';
import { getRoutineStreakCached, type RoutineStreak } from './streak';
import { hasTarget, isRestDay } from './targets';
import { completionKey, getDayProgress, isCompleted } from './week';

/**
 * 달성률 탭 카드 대시보드가 쓰는 작은 순수 계산 (tests/dashboard.test.ts).
 * 하루 집계(getDayProgress) · 기간 집계(getPeriodStat) · 스트릭(getRoutineStreak)을 그대로 재사용한다.
 */

/** 기간 안의 하루 — 날짜 키와 미래 여부 */
export interface RangeDay {
  dateKey: ISODateKey;
  isFuture: boolean;
}

/** 기간 첫날~마지막날(양 끝 포함)을 하루씩 나열한다 */
export function rangeDays(startKey: ISODateKey, lastKey: ISODateKey, todayKey: ISODateKey) {
  const days: RangeDay[] = [];
  for (let day = fromDateKey(startKey); toDateKey(day) <= lastKey; day = addDays(day, 1)) {
    const dateKey = toDateKey(day);
    days.push({ dateKey, isFuture: dateKey > todayKey });
  }
  return days;
}

/** 지나간 하루의 집계 */
export interface DayTally {
  dateKey: ISODateKey;
  /** 월=0 … 일=6 */
  weekdayIndex: number;
  completed: number;
  total: number;
  ratio: number;
}

/** 날짜별 집계 — 미래 날은 뺀다. 그날 이미 시작한 루틴만 센다 (dayRatios 와 같은 기준) */
export function dayTallies(
  log: CompletionLog,
  routines: readonly Routine[],
  days: ReadonlyArray<RangeDay>,
  startKeys: ReadonlyMap<string, ISODateKey | ''>,
): DayTally[] {
  const tallies: DayTally[] = [];
  for (const day of days) {
    if (day.isFuture) continue;
    const active = routines.filter((routine) => {
      const start = startKeys.get(routine.id) ?? '';
      return start === '' || start <= day.dateKey;
    });
    const progress = getDayProgress(active as Routine[], log, day.dateKey);
    tallies.push({
      dateKey: day.dateKey,
      weekdayIndex: weekdayIndex(fromDateKey(day.dateKey)),
      completed: progress.completed,
      total: progress.total,
      ratio: progress.ratio,
    });
  }
  return tallies;
}

/** 완벽한 날 — 그날 할 루틴을 모두 한 날 수 */
export function perfectDayCount(tallies: ReadonlyArray<DayTally>): number {
  return tallies.filter((day) => day.total > 0 && day.completed >= day.total).length;
}

/** 놓치기 쉬운 요일 */
export interface WeakWeekday {
  /** 월=0 … 일=6 */
  weekdayIndex: number;
  /** 그 요일의 평균 달성률 */
  ratio: number;
  /** 그 요일에 놓친 루틴 수 (합) */
  missed: number;
}

/**
 * 평균 달성률이 가장 낮은 요일. 할 루틴이 있던 날만 센다.
 * 놓친 게 하나도 없으면(모든 요일 100%) null, 같은 값이면 앞 요일.
 */
export function weakestWeekday(tallies: ReadonlyArray<DayTally>): WeakWeekday | null {
  const sums = Array.from({ length: 7 }, () => ({ ratio: 0, days: 0, missed: 0 }));
  for (const day of tallies) {
    if (day.total === 0) continue;
    const slot = sums[day.weekdayIndex];
    slot.ratio += day.ratio;
    slot.days += 1;
    slot.missed += day.total - day.completed;
  }
  let best: WeakWeekday | null = null;
  sums.forEach((slot, index) => {
    if (slot.days === 0) return;
    const ratio = slot.ratio / slot.days;
    if (!best || ratio < best.ratio) best = { weekdayIndex: index, ratio, missed: slot.missed };
  });
  const found = best as WeakWeekday | null;
  if (!found || found.missed === 0) return null;
  return found;
}

/** 지금 이어지는 연속 기록이 가장 긴 루틴 (주 단위는 7일로 환산해 견준다) */
export function bestCurrentStreak(
  routines: readonly Routine[],
  log: CompletionLog,
  today: Date,
): { routine: Routine; streak: RoutineStreak } | null {
  let best: { routine: Routine; streak: RoutineStreak } | null = null;
  let bestScore = 0;
  for (const routine of routines) {
    const streak = getRoutineStreakCached(routine, log, today);
    const score = streak.unit === '일' ? streak.count : streak.count * 7;
    if (score > bestScore) {
      bestScore = score;
      best = { routine, streak };
    }
  }
  return best;
}

/**
 * 기간 안에서 가장 길게 이어서 한 날 수 (루틴 하나).
 * 안 한 쉬는 날은 건너뛴다(끊지도 세지도 않는다). 세는 범위는 시작 날 ~ 마지막 날(미래 제외).
 */
export function longestRun(
  routine: Routine,
  log: CompletionLog,
  startKey: ISODateKey,
  lastKey: ISODateKey,
): number {
  let best = 0;
  let run = 0;
  for (let day = fromDateKey(startKey); toDateKey(day) <= lastKey; day = addDays(day, 1)) {
    const dateKey = toDateKey(day);
    if (isCompleted(log, dateKey, routine.id)) {
      run += 1;
      if (run > best) best = run;
    } else if (!isRestDay(routine, dateKey)) {
      run = 0;
    }
  }
  return best;
}

/** 기간 안 최고 연속 — 가장 길게 이어 한 루틴과 그 날 수 (없으면 null) */
export function bestRunInRange(
  routines: readonly Routine[],
  log: CompletionLog,
  startKey: ISODateKey,
  lastKey: ISODateKey,
  startKeys: ReadonlyMap<string, ISODateKey | ''>,
): { routine: Routine; count: number } | null {
  if (lastKey < startKey) return null;
  let best: { routine: Routine; count: number } | null = null;
  for (const routine of routines) {
    const created = startKeys.get(routine.id) ?? '';
    const from = created > startKey ? created : startKey;
    if (from > lastKey) continue;
    const count = longestRun(routine, log, from, lastKey);
    if (count > 0 && (!best || count > best.count)) best = { routine, count };
  }
  return best;
}

/** 가장 잘한 달 — 분모가 있는 달 중 달성률이 가장 높은 달 (같으면 앞 달) */
export function bestMonth(buckets: ReadonlyArray<MonthBucket>): MonthBucket | null {
  let best: MonthBucket | null = null;
  for (const bucket of buckets) {
    if (bucket.denominator === 0) continue;
    if (!best || bucket.ratio > best.ratio) best = bucket;
  }
  return best;
}

/** 지난 기간보다 몇 %p 올랐는지 (반올림한 % 끼리 뺀다). 어느 쪽이든 셀 게 없으면 null */
export function periodDelta(current: PeriodStat, previous: PeriodStat): number | null {
  if (current.totalDenominator === 0 || previous.totalDenominator === 0) return null;
  return Math.round(current.ratio * 100) - Math.round(previous.ratio * 100);
}

/**
 * 루틴 세부 달력의 하루 물 높이 (0~1).
 * 완료하면 1, 하루 목표 횟수(이상) 루틴은 못 채운 날도 횟수만큼 부분으로 찬다.
 */
export function routineDayFill(
  routine: Routine,
  log: CompletionLog,
  counts: CountLog | undefined,
  dateKey: ISODateKey,
): number {
  if (isCompleted(log, dateKey, routine.id)) return 1;
  if (!hasTarget(routine) || routine.targetMode === 'atMost') return 0;
  const count = counts?.[completionKey(dateKey, routine.id)] ?? 0;
  return Math.max(0, Math.min(1, count / routine.dailyTarget));
}

/** 루틴 세부 — 한 달 동안의 기록 요약 */
export interface RoutineMonthSummary {
  /** 센 날 수 (시작 날 ~ 오늘 또는 달 끝, 안 한 쉬는 날 제외) */
  days: number;
  /** 목표를 채운 날 수 */
  done: number;
  /** 하루 평균 횟수 (횟수 루틴만, 센 날 기준, 소수 첫째 자리) */
  average: number | null;
}

export function routineMonthSummary(
  routine: Routine,
  log: CompletionLog,
  counts: CountLog | undefined,
  monthStartKey: ISODateKey,
  monthLastKey: ISODateKey,
  todayKey: ISODateKey,
  startKey: ISODateKey | '',
): RoutineMonthSummary {
  const from = startKey > monthStartKey ? startKey : monthStartKey;
  const to = todayKey < monthLastKey ? todayKey : monthLastKey;
  let days = 0;
  let done = 0;
  let total = 0;
  for (let day = fromDateKey(from); toDateKey(day) <= to; day = addDays(day, 1)) {
    const dateKey = toDateKey(day);
    const completed = isCompleted(log, dateKey, routine.id);
    if (!completed && isRestDay(routine, dateKey)) continue;
    days += 1;
    if (completed) done += 1;
    total += counts?.[completionKey(dateKey, routine.id)] ?? 0;
  }
  const average = hasTarget(routine)
    ? days === 0
      ? 0
      : Math.round((total / days) * 10) / 10
    : null;
  return { days, done, average };
}

/**
 * 지난 기간의 '이맘때' — 지금 기간과 같은 만큼 지난 날.
 * 이번 달·올해 달성률은 기간 전체를 분모로 삼아 초반에 낮게 시작하므로,
 * 현재 기간은 지난 기간의 같은 시점과 견준다 (주: 7일 전, 달: 지난달 같은 날, 해: 작년 같은 날).
 */
export function previousSamePoint(period: 'week' | 'month' | 'year', today: Date): Date {
  if (period === 'week') return addDays(today, -7);
  if (period === 'month') {
    const last = new Date(today.getFullYear(), today.getMonth(), 0).getDate();
    return new Date(today.getFullYear(), today.getMonth() - 1, Math.min(today.getDate(), last));
  }
  const last = new Date(today.getFullYear() - 1, today.getMonth() + 1, 0).getDate();
  return new Date(today.getFullYear() - 1, today.getMonth(), Math.min(today.getDate(), last));
}

/** 그날(포함)까지의 완료 로그만 남긴다 */
export function logUntil(log: CompletionLog, lastKey: ISODateKey): CompletionLog {
  const result: CompletionLog = {};
  for (const key of Object.keys(log)) {
    if (key.slice(0, 10) <= lastKey) result[key] = log[key];
  }
  return result;
}

import { routinePointColor } from '../constants/emojiPalette';
import type { CompletionLog, ISODateKey, Routine } from '../models/types';
import {
  addDays,
  formatWeekRange,
  formatYearMonth,
  startOfDay,
  startOfWeek,
  toDateKey,
  weekdayIndex,
} from './date';
import { isRestDay } from './targets';
import { completionKey } from './week';

/**
 * 달성률 화면의 기간 집계 (주간 · 월간 · 연간).
 *
 * 완료 로그는 `YYYY-MM-DD#routineId` 평면 맵이므로, 기간 필터는
 * "앞 10글자(날짜) 문자열 비교"로 끝난다 — 날짜 키가 ISO라 사전순 = 시간순이다.
 */

export type StatsPeriod = 'week' | 'month' | 'year';

export const STATS_PERIODS: ReadonlyArray<{ key: StatsPeriod; label: string }> = [
  { key: 'week', label: '주간' },
  { key: 'month', label: '월간' },
  { key: 'year', label: '연간' },
];

/** 기간 경계와 라벨 */
export interface PeriodRange {
  period: StatsPeriod;
  /** 기간 첫날 */
  startKey: ISODateKey;
  /** 기간 마지막날 */
  lastKey: ISODateKey;
  /** 오늘까지 지나간 날 수 (오늘 포함, 미래는 세지 않는다) */
  elapsedDays: number;
  /** 기간 전체 날 수 */
  totalDays: number;
  label: string;
  /** 연간 잔디에서 '올해' 칸을 구분할 때 쓴다 */
  year: number;
}

function daysBetween(start: Date, end: Date): number {
  const ms = startOfDay(end).getTime() - startOfDay(start).getTime();
  return Math.round(ms / 86_400_000) + 1;
}

export function getPeriodRange(
  period: StatsPeriod,
  reference: Date = new Date(),
  /** '오늘' — 과거 주·월·년을 볼 때 '지나간 날 수'(분모)를 실제 오늘 기준으로 센다 */
  today: Date = reference,
): PeriodRange {
  const todayStart = startOfDay(today);

  if (period === 'week') {
    const start = startOfWeek(reference);
    const last = addDays(start, 6);
    return {
      period,
      startKey: toDateKey(start),
      lastKey: toDateKey(last),
      elapsedDays: Math.max(0, Math.min(7, daysBetween(start, todayStart))),
      totalDays: 7,
      label: `${formatWeekRange(reference)} · 월~일`,
      year: reference.getFullYear(),
    };
  }

  if (period === 'month') {
    const start = new Date(reference.getFullYear(), reference.getMonth(), 1);
    const last = new Date(reference.getFullYear(), reference.getMonth() + 1, 0);
    return {
      period,
      startKey: toDateKey(start),
      lastKey: toDateKey(last),
      elapsedDays: Math.max(0, Math.min(daysBetween(start, last), daysBetween(start, todayStart))),
      totalDays: last.getDate(),
      label: `${formatYearMonth(reference)} · 1일~${last.getDate()}일`,
      year: reference.getFullYear(),
    };
  }

  const start = new Date(reference.getFullYear(), 0, 1);
  const last = new Date(reference.getFullYear(), 11, 31);
  return {
    period,
    startKey: toDateKey(start),
    lastKey: toDateKey(last),
    // 윤년(366일)도 12월 31일까지 센다
    elapsedDays: Math.max(0, Math.min(daysBetween(start, last), daysBetween(start, todayStart))),
    totalDays: daysBetween(start, last),
    label: `${reference.getFullYear()}년 · 1월~12월`,
    year: reference.getFullYear(),
  };
}

/** 기간 안에서 루틴별로 완료한 날 수 */
export function countCompletions(
  log: CompletionLog,
  startKey: ISODateKey,
  lastKey: ISODateKey,
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const key of Object.keys(log)) {
    const dateKey = key.slice(0, 10);
    if (dateKey < startKey || dateKey > lastKey) continue;
    const routineId = key.slice(11);
    if (!routineId) continue;
    counts[routineId] = (counts[routineId] ?? 0) + 1;
  }
  return counts;
}

/** 기간 안에 루틴을 하나라도 한 날의 수 */
export function countActiveDays(
  log: CompletionLog,
  startKey: ISODateKey,
  lastKey: ISODateKey,
): number {
  const days = new Set<string>();
  for (const key of Object.keys(log)) {
    const dateKey = key.slice(0, 10);
    if (dateKey < startKey || dateKey > lastKey) continue;
    days.add(dateKey);
  }
  return days.size;
}

/**
 * 루틴을 세기 시작하는 날 (노션 4-1).
 * 만든 날이 기준이고, 그보다 앞선 날에 체크한 기록이 있으면 그날부터 센다.
 * 만든 날을 모르는 예전 루틴은 '' (= 제한 없음).
 */
export function routineStartKey(routine: Routine, log: CompletionLog): ISODateKey | '' {
  return buildRoutineStartKeys([routine], log).get(routine.id) ?? '';
}

/**
 * 모든 루틴의 시작 날을 로그를 한 번만 훑어 미리 계산한다.
 * 예전에는 getPeriodStat 이 루틴마다 routineStartKey 로 전체 로그를 다시 훑어
 * 비용이 루틴 수 × 로그 크기였다. 키는 countCompletions 와 같은 방식
 * (`YYYY-MM-DD#routineId`)으로 나누므로 결과는 예전과 같다.
 */
export function buildRoutineStartKeys(
  routines: readonly Routine[],
  log: CompletionLog,
): Map<string, ISODateKey | ''> {
  const earliest = new Map<string, ISODateKey>();
  for (const key of Object.keys(log)) {
    const dateKey = key.slice(0, 10) as ISODateKey;
    const routineId = key.slice(11);
    if (!routineId) continue;
    const prev = earliest.get(routineId);
    if (prev === undefined || dateKey < prev) earliest.set(routineId, dateKey);
  }
  const starts = new Map<string, ISODateKey | ''>();
  for (const routine of routines) {
    if (!routine.createdAt) {
      starts.set(routine.id, '');
      continue;
    }
    let start = toDateKey(new Date(routine.createdAt));
    const first = earliest.get(routine.id);
    if (first !== undefined && first < start) start = first;
    starts.set(routine.id, start);
  }
  return starts;
}

/** 두 날짜 키 사이(양 끝 포함)의 날 수 */
function daysInclusive(startKey: ISODateKey, lastKey: ISODateKey): number {
  if (startKey > lastKey) return 0;
  return daysBetween(fromKey(startKey), fromKey(lastKey));
}

/** 루틴 하나의 기간 달성 */
export interface RoutinePeriodStat {
  routine: Routine;
  /** 달성률 화면의 사각박스에 채우는 색 (이모지 포인트 컬러) */
  color: string;
  /** 완료한 날 수 */
  count: number;
  /** 분모 — 주간은 주간 목표, 월간·연간은 기간 전체 날 수 (만든 날부터, 안 한 쉬는 날 제외) */
  denominator: number;
  /** 0~1 */
  ratio: number;
  isGoalReached: boolean;
  /** 이 기간에서 세기 시작한 날 — 이보다 앞 칸은 미래 칸처럼 흐리게 (노션 4-2) */
  startKey: ISODateKey | '';
}

export interface PeriodStat {
  range: PeriodRange;
  /** 표시용 분모 단위: `회`(주간) 또는 `일`(월간·연간) */
  unit: '회' | '일';
  routines: RoutinePeriodStat[];
  totalCompleted: number;
  /** 모든 루틴의 분모 합 */
  totalDenominator: number;
  ratio: number;
  routinesAchieved: number;
  activeDays: number;
}

export function getPeriodStat(
  period: StatsPeriod,
  routines: readonly Routine[],
  log: CompletionLog,
  reference: Date = new Date(),
  today: Date = reference,
  /** buildRoutineStartKeys 로 미리 계산한 루틴별 시작 날 — 없으면 안에서 한 번 계산한다 */
  startKeys?: ReadonlyMap<string, ISODateKey | ''>,
): PeriodStat {
  const range = getPeriodRange(period, reference, today);
  const starts = startKeys ?? buildRoutineStartKeys(routines, log);
  const counts = countCompletions(log, range.startKey, range.lastKey);
  const unit: '회' | '일' = period === 'week' ? '회' : '일';

  // 지나간 마지막 날 (오늘 또는 기간 끝) — 쉬는 날을 셀 범위
  const elapsedLastKey =
    range.elapsedDays > 0
      ? toDateKey(addDays(fromKey(range.startKey), range.elapsedDays - 1))
      : null;

  const routineStats = routines.map<RoutinePeriodStat>((routine) => {
    const count = counts[routine.id] ?? 0;
    const goal = Math.max(1, Math.min(7, routine.weeklyGoal));
    // 쉬는 날은 루틴 화면처럼 '안 한 날'로 치지 않는다
    //  - 주간: 쉬는 요일을 뺀 날 수보다 목표가 크면 그만큼으로 줄인다 (예: 매일 + 주말 쉼 → 5회)
    //  - 월간·연간: 기간 전체 날 중 안 한 쉬는 날은 분모에서 뺀다 (쉬는 날에 했으면 그대로 센다)
    //  - 루틴을 기간 중간에 만들었으면 만든 날부터 센다 (노션 4-1)
    const created = starts.get(routine.id) ?? '';
    const countFrom = created > range.startKey ? created : range.startKey;
    let denominator: number;
    if (period === 'week') {
      // 만든 날부터 이번 주 끝까지 남은 날 중 쉬는 날이 아닌 날만큼만 목표로 삼는다
      let available = 0;
      for (let i = 0; i < 7; i += 1) {
        const key = toDateKey(addDays(fromKey(range.startKey), i));
        if (key >= countFrom && !isRestDay(routine, key)) available += 1;
      }
      const whole = 7 - (routine.restDays?.length ?? 0);
      denominator =
        countFrom > range.lastKey
          ? 0
          : available < whole
            ? Math.min(goal, Math.max(1, available))
            : Math.max(1, Math.min(goal, whole));
    } else {
      // 월간·연간 분모는 기간 전체(만든 날 ~ 기간 끝) — 달이 반쯤 지났으면 달성률도 반쯤에서 시작한다.
      // 쉬는 날은 빼고, 쉬는 날에 했으면 그날은 센다 (restDaysMissed 는 안 한 쉬는 날만 센다).
      // 아직 하루도 안 지난 미래 기간은 0.
      const days = elapsedLastKey ? daysInclusive(countFrom, range.lastKey) : 0;
      denominator = Math.max(
        0,
        days - (days > 0 ? restDaysMissed(routine, log, countFrom, range.lastKey) : 0),
      );
    }
    return {
      routine,
      color: routinePointColor(routine),
      count,
      denominator,
      ratio: denominator === 0 ? 0 : Math.min(1, count / denominator),
      isGoalReached: denominator > 0 && count >= denominator,
      startKey: created,
    };
  });

  const totalCompleted = routineStats.reduce((sum, item) => sum + item.count, 0);
  const totalDenominator = routineStats.reduce((sum, item) => sum + item.denominator, 0);

  return {
    range,
    unit,
    routines: routineStats,
    totalCompleted,
    totalDenominator,
    ratio: totalDenominator === 0 ? 0 : Math.min(1, totalCompleted / totalDenominator),
    routinesAchieved: routineStats.filter((item) => item.isGoalReached).length,
    activeDays: countActiveDays(log, range.startKey, range.lastKey),
  };
}

/** `YYYY-MM-DD` → 그날 00:00 (로컬) */
function fromKey(key: ISODateKey): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/** 기간 안(양끝 포함)에서 쉬는 날인데 하지 않은 날 수 */
export function restDaysMissed(
  routine: Routine,
  log: CompletionLog,
  startKey: ISODateKey,
  lastKey: ISODateKey,
): number {
  if (!routine.restDays || routine.restDays.length === 0) return 0;
  let missed = 0;
  for (let day = fromKey(startKey); toDateKey(day) <= lastKey; day = addDays(day, 1)) {
    const dateKey = toDateKey(day);
    if (isRestDay(routine, dateKey) && log[completionKey(dateKey, routine.id)] === undefined) {
      missed += 1;
    }
  }
  return missed;
}

/** 월간 그리드 한 칸 (달 시작 전 빈칸은 null) */
export interface MonthCell {
  dateKey: ISODateKey;
  day: number;
  isToday: boolean;
  isFuture: boolean;
}

/** 월간: 월~일 7칸 × (4~6)줄 */
export function getMonthGrid(
  reference: Date = new Date(),
  /** '오늘' — 과거 달을 볼 때 isToday/isFuture 를 실제 오늘 기준으로 판단한다 */
  today: Date = reference,
): Array<MonthCell | null> {
  const year = reference.getFullYear();
  const month = reference.getMonth();
  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const leading = weekdayIndex(first);
  const cells: Array<MonthCell | null> = [];
  const todayStart = startOfDay(today);

  for (let index = 0; index < leading; index += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, month, day);
    cells.push({
      dateKey: toDateKey(date),
      day,
      isToday: date.getTime() === todayStart.getTime(),
      isFuture: date.getTime() > todayStart.getTime(),
    });
  }
  while (cells.length % 7 !== 0) cells.push(null);

  return cells;
}

/** 연간 잔디 한 칸 */
export interface GrassCell {
  dateKey: ISODateKey;
  /** 올해 안의 날인지 (연초·연말의 빈칸 구분) */
  inYear: boolean;
  isToday: boolean;
  isFuture: boolean;
}

export interface GrassWeek {
  weekKey: ISODateKey;
  days: GrassCell[];
}

/**
 * 연간: 1월 1일이 속한 주(월요일 시작)부터 12월 31일이 속한 주까지.
 * 열 = 한 주, 행 = 월~일 → GitHub 잔디와 같은 모양이 된다.
 */
export function getYearGrass(
  reference: Date = new Date(),
  /** '오늘' — 과거 연도를 볼 때 isToday/isFuture 를 실제 오늘 기준으로 판단한다 */
  today: Date = reference,
): GrassWeek[] {
  const year = reference.getFullYear();
  const firstDay = new Date(year, 0, 1);
  const lastDay = new Date(year, 11, 31);
  const todayStart = startOfDay(today);

  const weeks: GrassWeek[] = [];
  let cursor = startOfWeek(firstDay);
  const lastWeekStart = startOfWeek(lastDay);

  while (cursor.getTime() <= lastWeekStart.getTime()) {
    const days: GrassCell[] = [];
    for (let index = 0; index < 7; index += 1) {
      const date = addDays(cursor, index);
      days.push({
        dateKey: toDateKey(date),
        inYear: date.getFullYear() === year,
        isToday: date.getTime() === todayStart.getTime(),
        isFuture: date.getTime() > todayStart.getTime(),
      });
    }
    weeks.push({ weekKey: toDateKey(cursor), days });
    cursor = addDays(cursor, 7);
  }

  return weeks;
}

/** 그 루틴이 그날 완료됐는지 (그리드 셀 색칠용) */
export function isRoutineDone(log: CompletionLog, dateKey: ISODateKey, routineId: string): boolean {
  return log[completionKey(dateKey, routineId)] !== undefined;
}

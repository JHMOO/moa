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
): PeriodRange {
  const today = startOfDay(reference);

  if (period === 'week') {
    const start = startOfWeek(reference);
    const last = addDays(start, 6);
    return {
      period,
      startKey: toDateKey(start),
      lastKey: toDateKey(last),
      elapsedDays: Math.max(0, Math.min(7, daysBetween(start, today))),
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
      elapsedDays: Math.max(0, Math.min(daysBetween(start, last), daysBetween(start, today))),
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
    elapsedDays: Math.max(0, Math.min(365, daysBetween(start, today))),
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

/** 루틴 하나의 기간 달성 */
export interface RoutinePeriodStat {
  routine: Routine;
  /** 달성률 화면의 사각박스에 채우는 색 (이모지 포인트 컬러) */
  color: string;
  /** 완료한 날 수 */
  count: number;
  /** 분모 — 주간은 주간 목표, 월간·연간은 지나간 날 수 */
  denominator: number;
  /** 0~1 */
  ratio: number;
  isGoalReached: boolean;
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
  routines: Routine[],
  log: CompletionLog,
  reference: Date = new Date(),
): PeriodStat {
  const range = getPeriodRange(period, reference);
  const counts = countCompletions(log, range.startKey, range.lastKey);
  const unit: '회' | '일' = period === 'week' ? '회' : '일';

  const routineStats = routines.map<RoutinePeriodStat>((routine) => {
    const count = counts[routine.id] ?? 0;
    const goal = Math.max(1, Math.min(7, routine.weeklyGoal));
    const denominator = period === 'week' ? goal : Math.max(1, range.elapsedDays);
    return {
      routine,
      color: routinePointColor(routine),
      count,
      denominator,
      ratio: Math.min(1, count / denominator),
      isGoalReached: count >= denominator,
    };
  });

  const totalCompleted = routineStats.reduce((sum, item) => sum + item.count, 0);
  const totalDenominator = routineStats.reduce(
    (sum, item) => sum + item.denominator,
    0,
  );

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

/** 달성률 화면 위쪽의 한 줄 요약 문구 */
export function describePeriodStat(stat: PeriodStat): string {
  const { range } = stat;
  if (range.period === 'week') {
    return `루틴 ${stat.routines.length}개 · 목표 달성 ${stat.routinesAchieved}개 · ${stat.activeDays}일 활동`;
  }
  return `루틴 ${stat.routines.length}개 · ${range.elapsedDays}일 중 ${stat.activeDays}일 활동 · 목표 달성 ${stat.routinesAchieved}개`;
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
): Array<MonthCell | null> {
  const year = reference.getFullYear();
  const month = reference.getMonth();
  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const leading = weekdayIndex(first);
  const cells: Array<MonthCell | null> = [];
  const today = startOfDay(reference);

  for (let index = 0; index < leading; index += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, month, day);
    cells.push({
      dateKey: toDateKey(date),
      day,
      isToday: date.getTime() === today.getTime(),
      isFuture: date.getTime() > today.getTime(),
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
export function getYearGrass(reference: Date = new Date()): GrassWeek[] {
  const year = reference.getFullYear();
  const firstDay = new Date(year, 0, 1);
  const lastDay = new Date(year, 11, 31);
  const today = startOfDay(reference);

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
        isToday: date.getTime() === today.getTime(),
        isFuture: date.getTime() > today.getTime(),
      });
    }
    weeks.push({ weekKey: toDateKey(cursor), days });
    cursor = addDays(cursor, 7);
  }

  return weeks;
}

/** 그 루틴이 그날 완료됐는지 (그리드 셀 색칠용) */
export function isRoutineDone(
  log: CompletionLog,
  dateKey: ISODateKey,
  routineId: string,
): boolean {
  return log[completionKey(dateKey, routineId)] !== undefined;
}


import type { CompletionLog, ISODateKey, Routine } from '../models/types';
import {
  bestMonth,
  bestRunInRange,
  dayTallies,
  longestRun,
  perfectDayCount,
  rangeDays,
  weakestWeekday,
  type WeakWeekday,
} from './dashboard';
import { toDateKey } from './date';
import { getPeriodStat, getYearGrass } from './periods';
import { yearMonthBuckets, type MonthBucket } from './stats';

/**
 * '모아 YYYY 돌아보기' (1년 리캡) 값 — 모두 기존 기간 집계(getPeriodStat) · 하루 집계(dayTallies)
 * · 연속 계산(longestRun/bestRunInRange) · 월별 집계(yearMonthBuckets)를 재사용한다.
 * 루틴은 만든 날(startKeys)부터 세고, 안 한 쉬는 날은 빼는 기존 규칙을 그대로 따른다.
 * (tests/recap.test.ts)
 */

/** 꾸준왕 후보로 삼는 최소 날 수 — 연말에 만든 루틴이 며칠만에 100% 로 뽑히지 않게 */
export const RECAP_MIN_DAYS = 14;

/** 잔디 한 칸 */
export interface RecapGrassCell {
  dateKey: ISODateKey;
  /** 0~1 — 그날 한 루틴 / 할 루틴 */
  ratio: number;
  /** 할 루틴이 있던 지나간 날 (아니면 빈 칸) */
  active: boolean;
  /** 그 해 안의 날 */
  inYear: boolean;
}

export interface RecapTopRoutine {
  routine: Routine;
  ratio: number;
  /** 완료한 날 */
  count: number;
  /** 센 날 (만든 날부터, 안 한 쉬는 날 제외) */
  days: number;
  /** 그 해 안에서 가장 길게 이어 한 날 수 */
  longestRun: number;
}

export interface RecapData {
  year: number;
  /** 그 해에 완료한 총 횟수 (지금 있는 루틴만) */
  totalCompleted: number;
  /** 그 해에 센 루틴 수 */
  routineCount: number;
  /** 그 해의 지나간 날 수 (지난해면 365/366) */
  dayCount: number;
  /** 연간 습관 달성률 0~1 */
  ratio: number;
  /** 그 해에 센 루틴 (점 색·요약용, 루틴 순서) */
  routines: Routine[];
  /** 가장 꾸준했던 루틴 (없으면 null) */
  top: RecapTopRoutine | null;
  months: MonthBucket[];
  /** 가장 빛났던 달 (없으면 null) */
  bestMonth: MonthBucket | null;
  /** 기록이 있는 첫 달·마지막 달 — 두 달 이상일 때만 */
  monthTrend: { first: MonthBucket; last: MonthBucket; delta: number } | null;
  perfectDays: number;
  /** 그 해 최고 연속 (루틴 하나 기준) */
  bestRun: { routine: Routine; count: number } | null;
  /** 53(54)주 × 7일 잔디 — 열 = 주(월요일 시작) */
  grass: RecapGrassCell[][];
  weakWeekday: WeakWeekday | null;
}

/** 그 해에 (지금 있는 루틴의) 완료 기록이 하나라도 있는지 — 입구 카드를 보일지 빠르게 판단 */
export function yearHasCompletions(
  log: CompletionLog,
  routines: readonly Routine[],
  year: number,
): boolean {
  const ids = new Set(routines.map((routine) => routine.id));
  const prefix = `${year}-`;
  for (const key of Object.keys(log)) {
    if (key.startsWith(prefix) && ids.has(key.slice(11))) return true;
  }
  return false;
}

const percentOf = (ratio: number) => Math.round(ratio * 100);

/** 그 해의 리캡 값을 만든다. 완료 기록이 없으면 null */
export function buildRecap(
  routines: readonly Routine[],
  log: CompletionLog,
  year: number,
  today: Date,
  startKeys: ReadonlyMap<string, ISODateKey | ''>,
): RecapData | null {
  const reference = new Date(year, 0, 1);
  const stat = getPeriodStat('year', routines, log, reference, today, startKeys);
  if (stat.totalCompleted === 0) return null;

  const todayKey = toDateKey(today);
  const { range } = stat;
  const lastElapsed = range.lastKey < todayKey ? range.lastKey : todayKey;
  const counted = stat.routines.filter((item) => item.denominator > 0 || item.count > 0);

  // 가장 꾸준했던 루틴 — 달성률이 가장 높은 루틴 (같으면 더 많이 한 루틴).
  // 센 날이 RECAP_MIN_DAYS 이상인 루틴 중에서 고르고, 그런 루틴이 없으면 전체에서 고른다.
  const candidates = counted.filter((item) => item.denominator >= RECAP_MIN_DAYS);
  const pool = (candidates.length > 0 ? candidates : counted).filter((item) => item.count > 0);
  let topItem: (typeof pool)[number] | null = null;
  for (const item of pool) {
    if (
      !topItem ||
      item.ratio > topItem.ratio ||
      (item.ratio === topItem.ratio && item.count > topItem.count)
    ) {
      topItem = item;
    }
  }
  let top: RecapTopRoutine | null = null;
  if (topItem) {
    const created = startKeys.get(topItem.routine.id) ?? '';
    const from = created > range.startKey ? created : range.startKey;
    top = {
      routine: topItem.routine,
      ratio: topItem.ratio,
      count: topItem.count,
      days: topItem.denominator,
      longestRun: from <= lastElapsed ? longestRun(topItem.routine, log, from, lastElapsed) : 0,
    };
  }

  const months = yearMonthBuckets(routines, log, year, today, startKeys);
  const withData = months.filter((bucket) => bucket.denominator > 0 && bucket.completed > 0);
  const monthTrend =
    withData.length >= 2
      ? {
          first: withData[0],
          last: withData[withData.length - 1],
          delta: percentOf(withData[withData.length - 1].ratio) - percentOf(withData[0].ratio),
        }
      : null;

  const days = rangeDays(range.startKey, range.lastKey, todayKey);
  const tallies = dayTallies(log, routines, days, startKeys);
  const tallyByKey = new Map(tallies.map((tally) => [tally.dateKey, tally]));

  const grass = getYearGrass(reference, today).map((week) =>
    week.days.map<RecapGrassCell>((cell) => {
      const tally = cell.inYear ? tallyByKey.get(cell.dateKey) : undefined;
      return {
        dateKey: cell.dateKey,
        ratio: tally ? tally.ratio : 0,
        active: !!tally && tally.total > 0,
        inYear: cell.inYear,
      };
    }),
  );

  return {
    year,
    totalCompleted: stat.totalCompleted,
    routineCount: counted.length,
    dayCount: range.elapsedDays,
    ratio: stat.ratio,
    routines: counted.map((item) => item.routine),
    top,
    months,
    bestMonth: bestMonth(months.filter((bucket) => bucket.completed > 0)),
    monthTrend,
    perfectDays: perfectDayCount(tallies),
    bestRun: bestRunInRange(routines, log, range.startKey, lastElapsed, startKeys),
    grass,
    weakWeekday: weakestWeekday(tallies),
  };
}

/** 리캡 슬라이드 종류 — 값이 없는 슬라이드는 건너뛴다 */
export type RecapSlideKind = 'total' | 'top' | 'month' | 'perfect' | 'grass' | 'summary';

export function recapSlides(data: RecapData): RecapSlideKind[] {
  const slides: RecapSlideKind[] = ['total'];
  if (data.top) slides.push('top');
  if (data.bestMonth) slides.push('month');
  if (data.perfectDays > 0 || data.bestRun) slides.push('perfect');
  slides.push('grass', 'summary');
  return slides;
}

/** 입구 카드를 보일 해 — 보고 있는 지난해, 1월이면 지금 기간 화면에서도 작년 */
export function recapEntryYear(
  viewingYear: number | null,
  isCurrent: boolean,
  today: Date,
): number | null {
  if (viewingYear !== null && viewingYear < today.getFullYear()) return viewingYear;
  if (isCurrent && today.getMonth() === 0) return today.getFullYear() - 1;
  return null;
}

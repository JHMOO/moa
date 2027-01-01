import type { CompletionLog, ISODateKey, Routine } from '../models/types';
import { getPeriodStat } from './periods';
import { getRoutineStreak } from './streak';
import { getDayProgress } from './week';

/**
 * HIG 달성률 화면이 쓰는 파생 계산 — 모두 기존 기간·스트릭·하루 집계 유틸을 재사용한다.
 * (화면에서 바로 그릴 수 있게 순수 함수로 두고 tests/stats.test.ts 로 검증한다)
 */

/** 연속 기록 요약 — 루틴 중 가장 긴 '지금 이어지고 있는' 연속 */
export interface StreakSummary {
  count: number;
  unit: '일' | '주';
}

/**
 * 루틴들 중 가장 긴 연속 기록.
 * 매일 루틴은 '일', 주간 목표 루틴은 '주' 단위라, 견줄 때는 주를 7일로 환산한다.
 * (1주 연속 > 5일 연속, 같은 값이면 먼저 만난 루틴을 쓴다)
 */
export function maxStreakAcross(
  routines: readonly Routine[],
  log: CompletionLog,
  reference: Date,
): StreakSummary {
  let best: StreakSummary = { count: 0, unit: '일' };
  let bestScore = 0;
  for (const routine of routines) {
    const streak = getRoutineStreak(routine, log, reference);
    const score = streak.unit === '일' ? streak.count : streak.count * 7;
    if (score > bestScore) {
      bestScore = score;
      best = { count: streak.count, unit: streak.unit };
    }
  }
  return best;
}

/** 하루 달성률 계산에 필요한 날짜 한 칸 */
export interface DayRatioInput {
  dateKey: ISODateKey;
  isFuture: boolean;
}

/**
 * 날짜별 하루 달성률(0~1) — 요일별 막대·월간 물 차오름에 쓴다.
 * 그날 이미 시작한 루틴만 세고(루틴 화면의 이번 주 띠와 같은 기준), 미래는 0.
 */
export function dayRatios(
  log: CompletionLog,
  routines: readonly Routine[],
  days: ReadonlyArray<DayRatioInput>,
  startKeys: ReadonlyMap<string, ISODateKey | ''>,
): number[] {
  return days.map((day) => {
    if (day.isFuture) return 0;
    const active = routines.filter((routine) => {
      const start = startKeys.get(routine.id) ?? '';
      return start === '' || start <= day.dateKey;
    });
    return getDayProgress(active as Routine[], log, day.dateKey).ratio;
  });
}

/** 한 달의 달성률 — 연간 화면의 12개월 막대와 분기 요약에 함께 쓴다 */
export interface MonthBucket {
  /** 0 = 1월 … 11 = 12월 */
  month: number;
  ratio: number;
  completed: number;
  denominator: number;
}

/** 그 해 1~12월의 기간 집계 (월간 달성률과 같은 getPeriodStat('month') 재사용) */
export function yearMonthBuckets(
  routines: readonly Routine[],
  log: CompletionLog,
  year: number,
  today: Date,
  startKeys?: ReadonlyMap<string, ISODateKey | ''>,
): MonthBucket[] {
  return Array.from({ length: 12 }, (_, month) => {
    const stat = getPeriodStat('month', routines, log, new Date(year, month, 1), today, startKeys);
    return {
      month,
      ratio: stat.ratio,
      completed: stat.totalCompleted,
      denominator: stat.totalDenominator,
    };
  });
}

/** 분기 요약 — 1~4분기 */
export interface QuarterSummary {
  /** 1 = 1분기 … 4 = 4분기 */
  quarter: number;
  ratio: number;
  completed: number;
  denominator: number;
}

/** 12개월 버킷을 3개월씩 묶어 분기 달성률을 만든다 (분모 0인 분기는 ratio 0) */
export function quarterSummaries(months: ReadonlyArray<MonthBucket>): QuarterSummary[] {
  return Array.from({ length: 4 }, (_, index) => {
    const slice = months.slice(index * 3, index * 3 + 3);
    const completed = slice.reduce((sum, item) => sum + item.completed, 0);
    const denominator = slice.reduce((sum, item) => sum + item.denominator, 0);
    return {
      quarter: index + 1,
      ratio: denominator === 0 ? 0 : Math.min(1, completed / denominator),
      completed,
      denominator,
    };
  });
}

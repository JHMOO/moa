import type { CompletionLog, ISODateKey, Routine } from '../../models/types';
import {
  bestCurrentStreak,
  bestMonth,
  bestRunInRange,
  dayTallies,
  perfectDayCount,
  periodDelta,
  rangeDays,
  weakestWeekday,
} from '../../utils/dashboard';
import { WEEKDAY_LABELS_LONG, formatWeekRange, startOfWeek, toDateKey } from '../../utils/date';
import {
  getMonthGrid,
  isRoutineDone,
  type MonthCell,
  type PeriodStat,
  type StatsPeriod,
} from '../../utils/periods';
import { dayRatios, yearMonthBuckets, type MonthBucket } from '../../utils/stats';
import { getRoutineStreakCached } from '../../utils/streak';
import { isRestDay } from '../../utils/targets';
import { getWeekDays, type WeekDay } from '../../utils/week';

/** 카드 한 장 (기록 3칸) */
export interface StatCardData {
  key: 'streak' | 'perfect' | 'weak' | 'bestMonth';
  emoji: string;
  meta: string;
  value: string;
  foot: string;
}

/** 칸 막대 한 칸 — done = 루틴 색, miss = 빈 칸, dim = 흐린 빈 칸(미래·시작 전·쉬는 날) */
export type SegmentState = 'done' | 'miss' | 'dim';

/** 루틴별 기록 카드 한 장 */
export interface RoutineCardData {
  routine: Routine;
  color: string;
  /** 기간 목표를 채웠는지 — 체크 원·카드 물들임 */
  achieved: boolean;
  /** `연속 N일` (없으면 null) */
  streak: string | null;
  segments: SegmentState[];
  foot: string;
}

export interface DashboardData {
  period: StatsPeriod;
  isCurrent: boolean;
  stat: PeriodStat;
  percent: number;
  /** 히어로 카드 위 작은 줄 */
  heroLabel: string;
  /** 지난 기간보다 %p (없으면 null) */
  delta: number | null;
  deltaLabel: string;
  week: { days: WeekDay[]; ratios: number[] } | null;
  month: { weeks: Array<Array<MonthCell | null>>; ratios: Map<string, number> } | null;
  year: { buckets: MonthBucket[]; currentMonth: number | null } | null;
  stats: StatCardData[];
  routines: RoutineCardData[];
  /** 공유 이미지 제목 (`이번 주 모아`) */
  shareTitle: string;
  /** 공유 이미지 부제 (기간) */
  shareSubtitle: string;
}

const pct = (ratio: number) => `${Math.round(ratio * 100)}%`;

/** 지금 보는 기간의 카드 대시보드 값을 만든다 (화면·미리보기·공유 이미지가 같이 쓴다) */
export function buildDashboard({
  period,
  reference,
  today,
  isCurrent,
  stat,
  prevStat,
  routines,
  completions,
  startKeys,
}: {
  period: StatsPeriod;
  reference: Date;
  today: Date;
  isCurrent: boolean;
  stat: PeriodStat;
  prevStat: PeriodStat;
  routines: readonly Routine[];
  completions: CompletionLog;
  startKeys: ReadonlyMap<string, ISODateKey | ''>;
}): DashboardData {
  const todayKey = toDateKey(today);
  const { range } = stat;
  const lastElapsed = range.lastKey < todayKey ? range.lastKey : todayKey;
  const days = rangeDays(range.startKey, range.lastKey, todayKey);
  const tallies = dayTallies(completions, routines, days, startKeys);
  const percent = Math.round(stat.ratio * 100);
  const month = reference.getMonth() + 1;
  const year = reference.getFullYear();

  const heroLabel =
    period === 'week'
      ? isCurrent
        ? '이번 주 습관 달성률'
        : '그 주 습관 달성률'
      : period === 'month'
        ? `${month}월 습관 달성률`
        : `${year}년 습관 달성률`;
  const deltaLabel =
    period === 'week'
      ? isCurrent
        ? '지난주보다'
        : '전 주보다'
      : period === 'month'
        ? isCurrent
          ? '지난달보다'
          : '전달보다'
        : isCurrent
          ? '작년보다'
          : '전년보다';

  // 🔥 연속 기록 — 이번 주는 '지금 이어지는' 연속, 그 밖은 기간 안 최고 연속
  let streakCard: StatCardData;
  const current =
    period === 'week' && isCurrent ? bestCurrentStreak(routines, completions, today) : null;
  if (period === 'week' && isCurrent) {
    streakCard = {
      key: 'streak',
      emoji: '🔥',
      meta: current ? current.routine.title : '아직 없어요',
      value: current ? `${current.streak.count}${current.streak.unit}` : '0일',
      foot: '연속 기록',
    };
  } else {
    const run = bestRunInRange(routines, completions, range.startKey, lastElapsed, startKeys);
    streakCard = {
      key: 'streak',
      emoji: '🔥',
      meta: run ? run.routine.title : '아직 없어요',
      value: `${run?.count ?? 0}일`,
      foot: '최고 연속',
    };
  }

  const perfectCard: StatCardData = {
    key: 'perfect',
    emoji: '⭐',
    meta: `${range.totalDays}일 중`,
    value: `${perfectDayCount(tallies)}일`,
    foot: '완벽한 날',
  };

  let thirdCard: StatCardData;
  let yearData: DashboardData['year'] = null;
  if (period === 'year') {
    const buckets = yearMonthBuckets(routines, completions, year, today, startKeys);
    const best = bestMonth(buckets);
    yearData = {
      buckets,
      currentMonth: year === today.getFullYear() ? today.getMonth() : null,
    };
    thirdCard = {
      key: 'bestMonth',
      emoji: '🏆',
      meta: best ? pct(best.ratio) : '기록 없음',
      value: best ? `${best.month + 1}월` : '—',
      foot: '가장 잘한 달',
    };
  } else {
    const weak = weakestWeekday(tallies);
    thirdCard = {
      key: 'weak',
      emoji: '📅',
      meta: weak
        ? period === 'week'
          ? `놓친 루틴 ${weak.missed}개`
          : `평균 ${pct(weak.ratio)}`
        : '놓친 날 없음',
      value: weak ? WEEKDAY_LABELS_LONG[weak.weekdayIndex] : '—',
      foot: '놓치기 쉬운',
    };
  }

  let weekData: DashboardData['week'] = null;
  let monthData: DashboardData['month'] = null;
  const weekDays = period === 'week' ? getWeekDays(reference, today) : [];
  if (period === 'week') {
    weekData = { days: weekDays, ratios: dayRatios(completions, routines, weekDays, startKeys) };
  } else if (period === 'month') {
    const grid = getMonthGrid(reference, today);
    const cells = grid.filter((cell): cell is MonthCell => cell !== null);
    const list = dayRatios(completions, routines, cells, startKeys);
    const ratios = new Map<string, number>();
    cells.forEach((cell, index) => ratios.set(cell.dateKey, list[index]));
    const weeks: Array<Array<MonthCell | null>> = [];
    for (let index = 0; index < grid.length; index += 7) weeks.push(grid.slice(index, index + 7));
    monthData = { weeks, ratios };
  }

  const routineCards = stat.routines.map<RoutineCardData>((item) => {
    const streak = getRoutineStreakCached(item.routine, completions, today);
    let segments: SegmentState[];
    let foot: string;
    if (period === 'week') {
      segments = weekDays.map((day) => {
        if (isRoutineDone(completions, day.dateKey, item.routine.id)) return 'done';
        if (
          day.isFuture ||
          (item.startKey !== '' && day.dateKey < item.startKey) ||
          isRestDay(item.routine, day.dateKey)
        ) {
          return 'dim';
        }
        return 'miss';
      });
      foot = `${item.count}/${item.denominator}`;
    } else {
      const filled = Math.round(item.ratio * 10);
      segments = Array.from({ length: 10 }, (_, index) => (index < filled ? 'done' : 'miss'));
      foot = pct(item.ratio);
    }
    return {
      routine: item.routine,
      color: item.color,
      achieved: item.isGoalReached,
      streak: streak.count > 0 ? `연속 ${streak.count}${streak.unit}` : null,
      segments,
      foot,
    };
  });

  const weekStart = startOfWeek(reference);
  const shareTitle =
    period === 'week'
      ? isCurrent
        ? '이번 주 모아'
        : `${weekStart.getMonth() + 1}월 ${weekStart.getDate()}일 주 모아`
      : period === 'month'
        ? `${month}월 모아`
        : `${year}년 모아`;
  const shareSubtitle =
    period === 'week'
      ? formatWeekRange(reference)
      : period === 'month'
        ? `${year}년 ${month}월`
        : `${year}년 1월 – 12월`;

  return {
    period,
    isCurrent,
    stat,
    percent,
    heroLabel,
    delta: periodDelta(stat, prevStat),
    deltaLabel,
    week: weekData,
    month: monthData,
    year: yearData,
    stats: [streakCard, perfectCard, thirdCard],
    routines: routineCards,
    shareTitle,
    shareSubtitle,
  };
}

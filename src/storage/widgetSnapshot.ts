import AsyncStorage from '@react-native-async-storage/async-storage';

import { routinePointColor } from '../constants/emojiPalette';
import type { CompletionLog, CountLog, ISODateKey, PersistedState, Routine } from '../models/types';
import { startOfWeek, toDateKey } from '../utils/date';
import { isRestDay } from '../utils/targets';
import { getCurrentStreak, getRoutineWeekProgress, getWeekDays, isCompleted } from '../utils/week';
import {
  buildRoutineStartKeys,
  getMonthGrid,
  getPeriodStat,
  getYearGrass,
  type StatsPeriod,
} from '../utils/periods';
import {
  WIDGET_TODAY_CAPACITY,
  isPeriodAllowed,
  statsCapacity,
  pickWidgetRoutines,
  type WidgetSettings,
  type WidgetSize,
  type WidgetStatsPeriod,
} from './widgetSettings';

/**
 * 위젯 스냅샷 — 위젯 미리보기와 2단계 WidgetKit이 함께 읽는 평평한 JSON.
 *
 * 지금(1단계, Expo Go)은 AsyncStorage의 `WIDGET_SNAPSHOT_KEY`에 쓴다.
 * 2단계에서는 같은 JSON을 App Group 컨테이너에 그대로 쓰면 된다.
 *
 *   suite:  group.com.jhmo.dailyroutine
 *   key:    widget_snapshot
 *   value:  JSON.stringify(WidgetSnapshot)
 *
 * 위젯은 RN 런타임 밖에서 돌기 때문에, 앱이 계산한 결과를 그대로 넣어 둔다.
 * AppIntent가 위젯에서 체크를 누르면 `completions`의 해당 키만 갱신하고,
 * 앱은 다음 실행 때 `updatedAt` 기준으로 합치면 된다.
 *
 * v3: 위젯을 아이폰 고정 규격(소 1:1 / 중 2:1 / 대 2:2)에 맞춰
 *     `today.size`·`stats.size`·`stats.period`를 싣고, 임의 개수(maxItems)를 없앴다.
 *
 * v3.1 (추가 필드만): `today.allItems`·`stats.allItems` 를 더했다.
 *     아이폰 위젯은 규격이 정해져 있어 `items`(규격 상한만큼 자른 목록)를 쓰고,
 *     안드로이드 위젯은 홈 화면에서 사용자가 리사이즈한 실제 크기에 맞춰
 *     `allItems`에서 필요한 만큼 잘라 그린다 (오늘·달성률 모두 24개까지 싣는다).
 *
 * v3.2 (추가 필드만): `theme`·`accentColor` 를 위젯 스냅샷 맨 위에 실었다.
 *     안드로이드 위젯이 앱(라이트·다크, 포인트 컬러)과 **같은 색**으로 그려지도록
 *     앱이 쓰는 값을 그대로 넘긴다. 기존 필드는 그대로다.
 */
export const WIDGET_SNAPSHOT_KEY = 'daily-routine-app:widget-snapshot';

/** 위젯 아이콘·목록에 필요한 루틴 하나의 상태 */
export interface WidgetRoutineItem {
  id: string;
  title: string;
  emoji: string;
  /** 이모지 포인트 컬러 — 위젯 체크·바 색 */
  color: string;
  weeklyGoal: number;
  /** 이번 주(월~일) 달성 횟수 */
  completedCount: number;
  isGoalReached: boolean;
  /** 월~일 완료 여부 */
  completedDays: boolean[];
  isCompletedToday: boolean;
  /** 오늘까지 이어진 연속 달성 일수 */
  currentStreak: number;
  /**
   * 쉬는 요일 (0=일 ~ 6=토, 루틴과 같은 값) — 없으면 쉬는 날 없음 (v3.3 추가 필드).
   * 위젯은 그리는 날짜의 요일로 다시 판단한다 (자정이 지나 앱을 열기 전에도 맞게).
   */
  restDays?: number[];
  /** 스냅샷 날짜가 쉬는 날이고 아직 안 했는지 — 미리보기용 */
  isRestToday?: boolean;
}

/** ① 오늘 루틴 체크 위젯 */
export interface WidgetTodayPayload {
  kind: 'today';
  title: string;
  /** 위젯 규격 */
  size: WidgetSize;
  /** 이 규격이 보여줄 수 있는 루틴 수 */
  capacity: number;
  /** 설정에 따라 위젯에 넣기로 한 루틴 수 */
  totalCount: number;
  /** 그중 오늘 완료한 수 */
  completedToday: number;
  /** 오늘 진행률의 분모 — 쉬는 날인데 안 한 루틴은 뺀다 (루틴 화면과 같은 규칙, v3.3) */
  progressTotal?: number;
  items: WidgetRoutineItem[];
  /**
   * 규격 상한과 무관한 전체 목록 (최대 24개).
   * 안드로이드 위젯이 실제 위젯 크기에 맞춰 잘라 쓴다. 아이폰 위젯은 `items`만 쓴다.
   */
  allItems: WidgetRoutineItem[];
  /** 규격 상한으로 접힌 항목 수 */
  hiddenCount: number;
}

/** 달성률 위젯의 월간 칸 하나 */
export interface WidgetMonthCell {
  dateKey: ISODateKey;
  day: number;
  done: boolean;
  isToday: boolean;
  isFuture: boolean;
  /** 하루 목표 횟수 루틴만: 그날 누른 횟수 — 덜 한 날은 채운 만큼, '이하'를 넘긴 날은 빨간 테두리 */
  count?: number;
}

/** 달성률 위젯의 연간 칸 하나 */
export interface WidgetYearDay {
  dateKey: ISODateKey;
  /** 올해 안의 날인지 (연초·연말의 빈칸 구분) */
  inYear: boolean;
  done: boolean;
  isToday: boolean;
  isFuture: boolean;
}

export interface WidgetYearWeek {
  weekKey: ISODateKey;
  days: WidgetYearDay[];
}

/**
 * 달성률 위젯의 루틴 한 줄.
 * 선택된 기간에 필요한 시각화 데이터만 담는다 (주간이면 `completedDays`,
 * 월간이면 `monthCells`, 연간이면 `yearWeeks`).
 */
export interface WidgetStatsItem {
  id: string;
  title: string;
  emoji: string;
  color: string;
  /** 기간 안에서 완료한 수 (주간 = 회, 월간·연간 = 일) */
  count: number;
  /** 분모 (주간 = 주간 목표, 월간·연간 = 기간 전체 날 수) */
  denominator: number;
  /** 0~1 */
  ratio: number;
  isGoalReached: boolean;
  /** 주간: 월~일 완료 여부 */
  completedDays?: boolean[];
  /** 주간 · 하루 목표 횟수 루틴만: 월~일 누른 횟수 (덜 한 날 부분 채움) */
  dayCounts?: number[];
  /**
   * 월간: 이번 달 7열 그리드 (달 시작 전 빈칸은 `null`).
   * 위젯은 `null` 을 빼고 1~말일만 **16열 × 2줄 짜은 정사각형**으로 접어 그린다.
   */
  monthCells?: Array<WidgetMonthCell | null>;
  /** 연간: 52~53주 × 월~일 잔디 */
  yearWeeks?: WidgetYearWeek[];
  /** 쉬는 요일 (0=일 ~ 6=토) — 그 날 안 한 칸은 옅게 그린다 (v3.3 추가 필드) */
  restDays?: number[];
  /** 세기 시작한 날 (루틴을 만든 날) — 이보다 앞 칸은 흐리게 (노션 4-2) */
  startKey?: string;
  /** 하루 목표 횟수 루틴만: 목표·방식·오늘 횟수 (월간 대형 칸 아래 '오늘 2/3 이상') */
  daily?: { target: number; mode: 'atLeast' | 'atMost'; today: number };
}

/** ② 달성률 위젯 (주간 · 월간 · 연간) */
export interface WidgetStatsPayload {
  kind: 'stats';
  title: string;
  size: WidgetSize;
  period: WidgetStatsPeriod;
  /** 예: `11월 23일 – 29일 · 월~일` */
  rangeLabel: string;
  /** 표시 단위: `회`(주간) 또는 `일`(월간·연간) */
  unit: '회' | '일';
  /** 0~1 — 선택한 루틴 전체 기준 */
  ratio: number;
  completedTotal: number;
  denominatorTotal: number;
  items: WidgetStatsItem[];
  /**
   * 규격 상한과 무관한 전체 목록 (최대 24개) — 안드로이드 위젯이 실제 크기에 맞춰 자른다.
   * `items` 는 `allItems` 의 앞부분이라 시각화 데이터도 그대로 들어 있다.
   */
  allItems: WidgetStatsItem[];
  capacity: number;
  hiddenCount: number;
}

/**
 * 앱 설정(테마·포인트 컬러) — 안드로이드 위젯이 배경·글자·막대 색을 앱과 맞출 때 쓴다.
 * 앱의 `useTheme()` 이 계산한 값을 그대로 싣는다 (테마가 '시스템'이면 지금 화면 기준).
 */
export interface WidgetAppearance {
  theme: 'light' | 'dark';
  /** 지금 테마에 맞는 포인트 컬러 (라이트 `#2C7FF9` / 다크 `#4C93FF`) */
  accentColor: string;
  /** 앱 테마 설정 — 'system' 이면 위젯이 기기 테마를 직접 따라간다 */
  themeMode?: 'system' | 'light' | 'dark';
  /** 라이트·다크 각각의 포인트 컬러 (위젯이 낮/밤 버전을 함께 그릴 때) */
  accentLight?: string;
  accentDark?: string;
}

export const DEFAULT_WIDGET_APPEARANCE: WidgetAppearance = {
  theme: 'light',
  accentColor: '#2C7FF9',
};

/** 안드로이드 위젯이 실제 크기에 맞춰 쓸 수 있게 싣는 오늘 루틴 상한 — 2열 × 12줄 */
export const ANDROID_TODAY_MAX_ITEMS = 40;
/** 안드로이드 위젯이 실제 크기에 맞춰 쓸 수 있게 싣는 달성률 항목 상한 — 3열 × 8줄 */
export const ANDROID_STATS_MAX_ITEMS = 40;

export interface WidgetSnapshot {
  version: 3;
  /** 스냅샷을 만든 시각 (epoch ms) */
  generatedAt: number;
  todayKey: ISODateKey;
  weekStart: ISODateKey;
  /** 앱 테마 — 안드로이드 위젯 배경·글자색 */
  theme: 'light' | 'dark';
  /** 앱 포인트 컬러 — 안드로이드 위젯 진행 막대·오늘 표시 */
  accentColor: string;
  /** 앱 테마 설정 — 'system' 이면 위젯이 기기 다크 모드를 직접 따라간다 (안드로이드 12+) */
  themeMode: 'system' | 'light' | 'dark';
  accentLight: string;
  accentDark: string;
  /** 이 스냅샷을 만든 설정 (2단계 위젯이 규격·기간을 맞출 때 사용) */
  config: WidgetSettings;
  today: WidgetTodayPayload;
  stats: WidgetStatsPayload;
  /**
   * iOS 전용: 주·월·연 세 기간 모두 — 달성률 위젯마다 기간을 따로 고를 수 있게 한다.
   * (안드로이드는 `stats` 하나만 쓴다)
   */
  periods?: Partial<Record<WidgetStatsPeriod, WidgetStatsPayload>>;
  /**
   * 하루 목표 횟수가 있는 루틴 — 위젯에서 누르면 체크 대신 횟수 +1 로 처리한다.
   * `day` 날짜의 횟수가 `today`. 날짜가 바뀌었으면 0 부터 센다.
   */
  counted?: Record<
    string,
    { target: number; mode: 'atLeast' | 'atMost'; day: ISODateKey; today: number }
  >;
  /**
   * iOS 실시간 현황(잠금화면·애플워치) — 위젯 표시 선택과 상관없이 모든 루틴의 오늘 상태.
   * 고른 루틴이 위젯 목록에 없어도 그릴 수 있게 따로 싣는다.
   */
  live?: Record<string, { title: string; emoji: string; color: string; done: boolean }>;
}

function toItem(
  routine: Routine,
  log: CompletionLog,
  days: ReturnType<typeof getWeekDays>,
  today: ISODateKey,
  reference: Date,
): WidgetRoutineItem {
  const progress = getRoutineWeekProgress(routine, log, days);
  return {
    id: routine.id,
    title: routine.title,
    emoji: routine.emoji,
    color: routinePointColor(routine),
    weeklyGoal: progress.goal,
    completedCount: progress.completedCount,
    isGoalReached: progress.isGoalReached,
    completedDays: progress.completedDays,
    isCompletedToday: isCompleted(log, today, routine.id),
    currentStreak: getCurrentStreak(log, routine.id, reference),
    ...(routine.restDays?.length
      ? {
          restDays: routine.restDays,
          isRestToday: isRestDay(routine, today) && !isCompleted(log, today, routine.id),
        }
      : {}),
  };
}

/** 쉬는 요일 목록에 그날(`YYYY-MM-DD`)이 들어 있는지 — 위젯 미리보기용 */
export function isRestOn(restDays: readonly number[] | undefined, dateKey: ISODateKey): boolean {
  if (!restDays || restDays.length === 0) return false;
  const [year, month, day] = dateKey.split('-').map(Number);
  return restDays.includes(new Date(year, month - 1, day).getDay());
}

export function buildTodayWidgetPayload(
  routines: Routine[],
  log: CompletionLog,
  settings: WidgetSettings,
  reference: Date = new Date(),
): WidgetTodayPayload {
  const days = getWeekDays(reference);
  const today = toDateKey(reference);
  const selected = pickWidgetRoutines(routines, settings);
  const all = selected.map((routine) => toItem(routine, log, days, today, reference));

  const visible = settings.showCompleted ? all : all.filter((item) => !item.isCompletedToday);
  // ★ 루틴 화면에서 정한 순서를 위젯도 그대로 따른다 (완료한 항목을 아래로 몰지 않는다).
  //   순서 편집의 결과가 위젯에 바로 보여야 '동기화됐다'고 느낄 수 있다.
  const ordered = visible;

  const capacity = WIDGET_TODAY_CAPACITY[settings.todaySize];
  // 안드로이드 위젯은 홈 화면에서 늘린 크기만큼 더 보여 줄 수 있게 넉넉한 상한(24개)까지 싣는다.
  // allItems 는 완료 여부와 관계없이 모두 싣는다. '완료 숨기기'는 안드로이드 위젯이
  // 그리는 날이 스냅샷의 날과 같을 때만 직접 거른다 — 그래야 자정이 지나 앱을 열기 전에도
  // 어제 완료한 루틴이 오늘 위젯에서 사라지지 않는다.
  const allItems = all.slice(0, Math.max(capacity, ANDROID_TODAY_MAX_ITEMS));
  const items = ordered.slice(0, capacity);

  return {
    kind: 'today',
    title: '오늘의 루틴',
    size: settings.todaySize,
    capacity,
    totalCount: all.length,
    completedToday: all.filter((item) => item.isCompletedToday).length,
    progressTotal: all.filter((item) => !item.isRestToday).length,
    items,
    allItems,
    hiddenCount: Math.max(0, ordered.length - items.length),
  };
}

function periodTitle(period: StatsPeriod): string {
  if (period === 'week') return '이번 주 달성';
  if (period === 'month') return '이번 달 달성';
  return '올해 달성';
}

export function buildStatsWidgetPayload(
  routines: Routine[],
  log: CompletionLog,
  settings: WidgetSettings,
  reference: Date = new Date(),
  counts: CountLog = {},
  /** buildRoutineStartKeys 로 미리 계산한 루틴별 시작 날 (스냅샷의 기간별 페이로드가 공유) */
  startKeys?: ReadonlyMap<string, ISODateKey | ''>,
): WidgetStatsPayload {
  const size = settings.statsSize;
  const period: StatsPeriod = isPeriodAllowed(size, settings.statsPeriod)
    ? settings.statsPeriod
    : 'week';

  const selected = pickWidgetRoutines(routines, settings);
  const stat = getPeriodStat(period, selected, log, reference, reference, startKeys);
  const capacity = statsCapacity(size, period);
  // 아이폰 규격 상한(대형 8개)까지만 담는다 — 안드로이드 위젯은 홈 화면에서 늘린
  // 크기만큼 `allItems` 에서 더 꺼내 쓸 수 있도록 넉넉히 싣는다.
  const visible = stat.routines.slice(0, Math.max(capacity, ANDROID_STATS_MAX_ITEMS));

  const days = period === 'week' ? getWeekDays(reference) : [];
  const monthGrid = period === 'month' ? getMonthGrid(reference) : [];
  const yearWeeks = period === 'year' ? getYearGrass(reference) : [];

  /** 루틴별 완료 날짜 집합 — 칸마다 키 문자열을 만드는 대신 한 번만 모아 둔다 (연간 365칸 × 루틴 수) */
  const doneDatesByRoutine = new Map<string, Set<string>>();
  for (const key of Object.keys(log)) {
    const dateKey = key.slice(0, 10);
    const routineId = key.slice(11);
    if (!routineId) continue;
    const set = doneDatesByRoutine.get(routineId);
    if (set) {
      set.add(dateKey);
    } else {
      doneDatesByRoutine.set(routineId, new Set([dateKey]));
    }
  }
  const doneDatesOf = (routineId: string) => doneDatesByRoutine.get(routineId) ?? new Set<string>();

  const todayKey = toDateKey(reference);
  const allItems: WidgetStatsItem[] = visible.map((routineStat) => {
    const routine = routineStat.routine;
    const hasTarget = typeof routine.dailyTarget === 'number' && routine.dailyTarget >= 1;
    const countOn = (dateKey: string) => counts[`${dateKey}#${routine.id}`] ?? 0;
    const base: WidgetStatsItem = {
      id: routineStat.routine.id,
      title: routineStat.routine.title,
      emoji: routineStat.routine.emoji,
      color: routineStat.color,
      count: routineStat.count,
      denominator: routineStat.denominator,
      ratio: routineStat.ratio,
      isGoalReached: routineStat.isGoalReached,
      ...(routineStat.routine.restDays?.length ? { restDays: routineStat.routine.restDays } : {}),
      ...(routineStat.startKey ? { startKey: routineStat.startKey } : {}),
      ...(hasTarget
        ? {
            daily: {
              target: routine.dailyTarget as number,
              mode: routine.targetMode === 'atMost' ? ('atMost' as const) : ('atLeast' as const),
              today: countOn(todayKey),
            },
          }
        : {}),
    };
    // 루틴을 만들기 전 칸은 미래 칸처럼 흐리게 (노션 4-2)
    const beforeStart = (dateKey: string, done: boolean) => !done && dateKey < routineStat.startKey;

    const doneDates = doneDatesOf(routineStat.routine.id);

    if (period === 'week') {
      return {
        ...base,
        completedDays: days.map((day) => doneDates.has(day.dateKey)),
        ...(hasTarget ? { dayCounts: days.map((day) => countOn(day.dateKey)) } : {}),
      };
    }

    if (period === 'month') {
      return {
        ...base,
        monthCells: monthGrid.map((cell) =>
          cell
            ? {
                dateKey: cell.dateKey,
                day: cell.day,
                done: doneDates.has(cell.dateKey),
                isToday: cell.isToday,
                isFuture: cell.isFuture || beforeStart(cell.dateKey, doneDates.has(cell.dateKey)),
                ...(hasTarget ? { count: countOn(cell.dateKey) } : {}),
              }
            : null,
        ),
      };
    }

    return {
      ...base,
      yearWeeks: yearWeeks.map((week) => ({
        weekKey: week.weekKey,
        days: week.days.map((day) => ({
          dateKey: day.dateKey,
          inYear: day.inYear,
          done: doneDates.has(day.dateKey),
          isToday: day.isToday,
          isFuture: day.isFuture || beforeStart(day.dateKey, doneDates.has(day.dateKey)),
        })),
      })),
    };
  });

  const items = allItems.slice(0, capacity);

  return {
    kind: 'stats',
    title: periodTitle(period),
    size,
    period,
    rangeLabel: stat.range.label,
    unit: stat.unit,
    ratio: stat.ratio,
    completedTotal: stat.totalCompleted,
    denominatorTotal: stat.totalDenominator,
    items,
    allItems,
    capacity,
    hiddenCount: Math.max(0, stat.routines.length - items.length),
  };
}

export function buildWidgetSnapshot(
  state: PersistedState,
  settings: WidgetSettings,
  reference: Date = new Date(),
  appearance: WidgetAppearance = DEFAULT_WIDGET_APPEARANCE,
  options: { allPeriods?: boolean } = {},
): WidgetSnapshot {
  // 루틴별 시작 날은 로그를 한 번만 훑어 계산하고, 아래 기간별 페이로드가 나눠 쓴다
  const startKeys = buildRoutineStartKeys(state.routines, state.completions);
  const periods = options.allPeriods
    ? Object.fromEntries(
        (['week', 'month', 'year'] as const).map((period) => [
          period,
          buildStatsWidgetPayload(
            state.routines,
            state.completions,
            // 기간마다 대형 기준으로 만든다 (위젯 크기는 홈 화면에서 정해진다)
            { ...settings, statsSize: 'large', statsPeriod: period },
            reference,
            state.counts,
            startKeys,
          ),
        ]),
      )
    : undefined;
  return {
    version: 3,
    generatedAt: Date.now(),
    todayKey: toDateKey(reference),
    weekStart: toDateKey(startOfWeek(reference)),
    theme: appearance.theme,
    accentColor: appearance.accentColor,
    themeMode: appearance.themeMode ?? 'light',
    accentLight: appearance.accentLight ?? appearance.accentColor,
    accentDark: appearance.accentDark ?? appearance.accentColor,
    config: settings,
    today: buildTodayWidgetPayload(state.routines, state.completions, settings, reference),
    stats: buildStatsWidgetPayload(
      state.routines,
      state.completions,
      settings,
      reference,
      state.counts,
      startKeys,
    ),
    ...(periods ? { periods } : {}),
    ...countedFor(state, toDateKey(reference)),
    live: liveFor(state, toDateKey(reference)),
  };
}

function liveFor(state: PersistedState, dateKey: ISODateKey): NonNullable<WidgetSnapshot['live']> {
  const live: NonNullable<WidgetSnapshot['live']> = {};
  for (const routine of state.routines) {
    live[routine.id] = {
      title: routine.title,
      emoji: routine.emoji,
      color: routinePointColor(routine),
      done: isCompleted(state.completions, dateKey, routine.id),
    };
  }
  return live;
}

function countedFor(state: PersistedState, dateKey: ISODateKey): Pick<WidgetSnapshot, 'counted'> {
  const counted: NonNullable<WidgetSnapshot['counted']> = {};
  for (const routine of state.routines) {
    if (typeof routine.dailyTarget !== 'number' || routine.dailyTarget < 1) continue;
    counted[routine.id] = {
      target: routine.dailyTarget,
      mode: routine.targetMode === 'atMost' ? 'atMost' : 'atLeast',
      day: dateKey,
      today: state.counts?.[`${dateKey}#${routine.id}`] ?? 0,
    };
  }
  return Object.keys(counted).length > 0 ? { counted } : {};
}

/**
 * 스냅샷 저장. Expo Go에서는 AsyncStorage에 두고,
 * 2단계에서는 같은 JSON을 App Group `widget_snapshot`에 쓴다.
 */
export async function writeWidgetSnapshot(snapshot: WidgetSnapshot): Promise<void> {
  await AsyncStorage.setItem(WIDGET_SNAPSHOT_KEY, JSON.stringify(snapshot));
}

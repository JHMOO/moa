import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * 위젯 설정.
 *
 * 아이폰 홈 화면 위젯의 실제 고정 규격 세 가지에 맞춘다.
 *   - 소 (small, 1:1 정사각형)
 *   - 중 (medium, 2:1 가로형)
 *   - 대 (large, 2:2 큰 정사각형)
 *
 * ① 바로 달성 체크 위젯: 크기만 고르면 표시 개수·레이아웃이 자동으로 맞춰진다.
 * ② 달성률 위젯: 크기 + 기간(주간·월간·연간). 소형은 연간을 지원하지 않는다.
 *
 * 위젯(홈 화면)과 앱 안의 위젯 미리보기가 같은 값을 쓰도록 AsyncStorage에 저장하고,
 * `widgetSnapshot`에도 함께 실어 보낸다.
 * 2단계(App Group)에서는 이 JSON을 `UserDefaults(suiteName:)`에 그대로 쓴다.
 */

/** 위젯 고정 규격 */
export type WidgetSize = 'small' | 'medium' | 'large';

/** 달성률 위젯의 기간 */
export type WidgetStatsPeriod = 'week' | 'month' | 'year';

export interface WidgetSettings {
  /** 위젯에 표시할 루틴 id. `null` = 전체 루틴 */
  selectedRoutineIds: string[] | null;
  /** ① 오늘 체크 위젯 크기 */
  todaySize: WidgetSize;
  /** ② 달성률 위젯 크기 */
  statsSize: WidgetSize;
  /** ② 달성률 위젯 기간 */
  statsPeriod: WidgetStatsPeriod;
  /** 오늘 이미 완료한 루틴도 위젯에 남길지 */
  showCompleted: boolean;
}

export const WIDGET_SETTINGS_KEY = 'daily-routine-app:widget-settings';

/** 크기 선택 세그먼트 (소 | 중 | 대) */
export const WIDGET_SIZE_OPTIONS: ReadonlyArray<{
  key: WidgetSize;
  label: string;
  /** 미리보기·설정 안내에 쓰는 규격 설명 */
  caption: string;
}> = [
  { key: 'small', label: '소', caption: '1:1 정사각형' },
  { key: 'medium', label: '중', caption: '2:1 가로형' },
  { key: 'large', label: '대', caption: '2:2 큰 정사각형' },
];

/** 기간 선택 세그먼트 (주간 | 월간 | 연간) */
export const WIDGET_PERIOD_OPTIONS: ReadonlyArray<{
  key: WidgetStatsPeriod;
  label: string;
  /** 소형 위젯에서 고를 수 없는 기간 */
  smallDisabled?: boolean;
}> = [
  { key: 'week', label: '주간' },
  { key: 'month', label: '월간' },
  { key: 'year', label: '연간', smallDisabled: true },
];

/**
 * ① 오늘 체크 위젯이 크기별로 보여주는 루틴 수.
 * 대형은 2열 × 9줄 = 18개까지 한눈에 보여 준다 (달성률 위젯의 18개와 같은 수).
 */
export const WIDGET_TODAY_CAPACITY: Record<WidgetSize, number> = {
  small: 3,
  medium: 4,
  large: 18,
};

/** ② 달성률 위젯이 크기별로 보여주는 루틴 수 (주간 기준, 대형은 2열 × 4줄) */
export const WIDGET_STATS_CAPACITY: Record<WidgetSize, number> = {
  small: 2,
  medium: 3,
  large: 8,
};

/**
 * 달성률 위젯의 규격·기간별 표시 루틴 수.
 *
 * - 주간: 7개 점 한 줄이라 소 2 · 중 3 · 대 8(2열 × 4줄)
 * - 월간: 1~말일을 **작은 정사각형 두 줄(16열 × 2줄)** 로 접어 보여 주므로
 *   한 줄 높이가 훨씬 낮다 — 소 3 · 중 4 · 대 15(3열 × 5줄)
 * - 연간: 52주 잔디라 주간과 같은 2 · 3 · 8
 */
export function statsCapacity(size: WidgetSize, period: WidgetStatsPeriod): number {
  if (period === 'month') {
    // 대형: 3열 × 5줄 — 칸 아래 '오늘 n/m' 줄이 들어갈 자리를 남긴다
    if (size === 'large') return 15;
    return size === 'medium' ? 4 : 3;
  }
  if (period === 'week') return WIDGET_STATS_CAPACITY[size];
  if (size === 'large') return 8;
  return 2;
}

/**
 * 달성률 위젯을 여러 칸 그리드로 그릴 때의 열 수.
 *
 * 월간은 하루를 작은 정사각 타일 하나로 접어 그리므로 한 칸이 낮아,
 * 대형에서 3열 × 5줄 = 15개까지 넣는다 (칸 아래 '오늘 n/m' 줄 자리). 주간·연간은 시각화가 한 줄이라 2열.
 * 소형·중형은 한 줄씩 늘어놓는 목록이라 1열이다.
 */
export function statsGridColumns(size: WidgetSize, period: WidgetStatsPeriod): number {
  if (size === 'large') return period === 'month' ? 3 : 2;
  return 1;
}

/** 위젯 규격의 가로:세로 비율 (미리보기 카드 크기 계산용) */
export const WIDGET_SIZE_ASPECT: Record<WidgetSize, number> = {
  small: 1,
  medium: 2,
  large: 1,
};

/** 작은 사이드 위젯(소)은 주간·월간만 — 연간은 너무 촘촘해 읽을 수 없다 */
export function isPeriodAllowed(size: WidgetSize, period: WidgetStatsPeriod): boolean {
  if (period === 'year') return size !== 'small';
  return true;
}

/** 크기·기간 조합을 항상 유효하게 맞춘다 (소형 + 연간 → 주간) */
export function normalizeStatsView(
  size: WidgetSize,
  period: WidgetStatsPeriod,
): { statsSize: WidgetSize; statsPeriod: WidgetStatsPeriod } {
  return { statsSize: size, statsPeriod: isPeriodAllowed(size, period) ? period : 'week' };
}

export const DEFAULT_WIDGET_SETTINGS: WidgetSettings = {
  selectedRoutineIds: null,
  todaySize: 'medium',
  statsSize: 'medium',
  statsPeriod: 'week',
  showCompleted: true,
};

const WIDGET_SIZES: WidgetSize[] = ['small', 'medium', 'large'];
const WIDGET_PERIODS: WidgetStatsPeriod[] = ['week', 'month', 'year'];

function isWidgetSize(value: unknown): value is WidgetSize {
  return typeof value === 'string' && WIDGET_SIZES.includes(value as WidgetSize);
}

function isWidgetPeriod(value: unknown): value is WidgetStatsPeriod {
  return typeof value === 'string' && WIDGET_PERIODS.includes(value as WidgetStatsPeriod);
}

/**
 * 예전 버전(개수 3~6 선택) 설정을 새 규격으로 옮긴다.
 * 저장된 값이 없거나 깨졌으면 기본값을 쓴다.
 */
function migrateLegacySize(maxItems: unknown): WidgetSize {
  if (typeof maxItems !== 'number' || !Number.isFinite(maxItems)) return 'medium';
  if (maxItems <= 3) return 'small';
  if (maxItems === 4) return 'medium';
  return 'large';
}

/** 저장된 설정을 읽는다. 없거나 깨졌으면 기본값. */
export async function loadWidgetSettings(): Promise<WidgetSettings> {
  try {
    const raw = await AsyncStorage.getItem(WIDGET_SETTINGS_KEY);
    if (!raw) return DEFAULT_WIDGET_SETTINGS;

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return DEFAULT_WIDGET_SETTINGS;
    }
    const candidate = parsed as Partial<WidgetSettings> & { maxItems?: unknown };
    const selected = Array.isArray(candidate.selectedRoutineIds)
      ? candidate.selectedRoutineIds.filter((id): id is string => typeof id === 'string')
      : null;

    const legacySize = migrateLegacySize(candidate.maxItems);
    const todaySize = isWidgetSize(candidate.todaySize) ? candidate.todaySize : legacySize;
    const statsSize = isWidgetSize(candidate.statsSize) ? candidate.statsSize : legacySize;
    const statsPeriod = isWidgetPeriod(candidate.statsPeriod) ? candidate.statsPeriod : 'week';
    const normalized = normalizeStatsView(statsSize, statsPeriod);

    return {
      selectedRoutineIds: selected,
      todaySize,
      statsSize: normalized.statsSize,
      statsPeriod: normalized.statsPeriod,
      showCompleted:
        typeof candidate.showCompleted === 'boolean'
          ? candidate.showCompleted
          : DEFAULT_WIDGET_SETTINGS.showCompleted,
    };
  } catch (error) {
    console.warn('[widget] 설정을 읽지 못했습니다. 기본값으로 시작합니다.', error);
    return DEFAULT_WIDGET_SETTINGS;
  }
}

export async function saveWidgetSettings(settings: WidgetSettings): Promise<void> {
  await AsyncStorage.setItem(WIDGET_SETTINGS_KEY, JSON.stringify(settings));
}

/** 루틴 목록에서 위젯에 실제로 보여줄 루틴만 고른다 (목록 순서 유지) */
export function pickWidgetRoutines<T extends { id: string }>(
  routines: T[],
  settings: WidgetSettings,
): T[] {
  if (settings.selectedRoutineIds === null) return routines;
  const allowed = new Set(settings.selectedRoutineIds);
  return routines.filter((routine) => allowed.has(routine.id));
}

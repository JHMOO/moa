import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * 위젯 설정.
 *
 * 위젯(홈 화면)과 앱 안의 위젯 미리보기가 같은 값을 쓰도록
 * AsyncStorage에 저장하고, `widgetSnapshot`에도 함께 실어 보낸다.
 * 2단계(App Group)에서는 이 JSON을 `UserDefaults(suiteName:)`에 그대로 쓴다.
 */
export interface WidgetSettings {
  /** 위젯에 표시할 루틴 id. `null` = 전체 루틴 */
  selectedRoutineIds: string[] | null;
  /** 위젯에 표시할 최대 개수 (3~6) */
  maxItems: number;
  /** 오늘 이미 완료한 루틴도 위젯에 남길지 */
  showCompleted: boolean;
}

export const WIDGET_SETTINGS_KEY = 'daily-routine-app:widget-settings';

export const WIDGET_MAX_ITEMS_OPTIONS = [3, 4, 5, 6] as const;

export const DEFAULT_WIDGET_SETTINGS: WidgetSettings = {
  selectedRoutineIds: null,
  maxItems: 4,
  showCompleted: true,
};

function clampMaxItems(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return DEFAULT_WIDGET_SETTINGS.maxItems;
  }
  return Math.max(3, Math.min(6, Math.round(value)));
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
    const candidate = parsed as Partial<WidgetSettings>;
    const selected = Array.isArray(candidate.selectedRoutineIds)
      ? candidate.selectedRoutineIds.filter(
          (id): id is string => typeof id === 'string',
        )
      : null;

    return {
      selectedRoutineIds: selected,
      maxItems: clampMaxItems(candidate.maxItems),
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

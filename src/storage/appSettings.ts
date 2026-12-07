import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * 앱 설정 — 테마 · 햅틱.
 *
 * - 테마: 시스템(아이폰 설정을 따름) / 라이트 / 다크.
 * - 햅틱: 체크할 때 가볍게 울리는 진동.
 *
 * 포인트 색은 앱 아이콘(모아, 파란 점)의 색으로 고정돼 있다 (`POINT_COLOR`).
 * 설정에서 고르지 않으므로 저장하지도 않는다.
 */

export type ThemeMode = 'system' | 'light' | 'dark';

export const THEME_MODE_OPTIONS: ReadonlyArray<{ key: ThemeMode; label: string }> = [
  { key: 'system', label: '시스템' },
  { key: 'light', label: '라이트' },
  { key: 'dark', label: '다크' },
];

/**
 * 앱 포인트 컬러 — 아이콘(`assets/icon.png`)의 진한 파란 점에서 그대로 뽑은 값.
 * 다크 테마에서는 어두운 바탕에서도 읽히도록 한 단계 밝은 파랑을 쓴다.
 */
export const POINT_COLOR = {
  /** 라이트 테마 — #2C7FF9 */
  light: '#2C7FF9',
  /** 다크 테마 — #4C93FF */
  dark: '#4C93FF',
  /** 포인트 색 위에 얹는 글자·아이콘 색 */
  onLight: '#FFFFFF',
  onDark: '#111111',
} as const;

/** 루틴 탭 보기 방식 — 카드(3열 그리드, 기본) | 리스트 */
export type RoutineLayout = 'card' | 'list';

/** 디자인 — 기본(평면, 기본값) | 뉴모피즘(노션 1-7) */
export type DesignStyle = 'neu' | 'flat';

export const DESIGN_STYLE_OPTIONS: ReadonlyArray<{ key: DesignStyle; label: string }> = [
  { key: 'flat', label: '기본' },
  { key: 'neu', label: '뉴모피즘' },
];

export const ROUTINE_LAYOUT_OPTIONS: ReadonlyArray<{ key: RoutineLayout; label: string }> = [
  { key: 'card', label: '카드' },
  { key: 'list', label: '리스트' },
];

export interface AppSettings {
  /** 시스템 | 라이트 | 다크 */
  themeMode: ThemeMode;
  /** 체크할 때 햅틱 진동 */
  haptics: boolean;
  /** 루틴 탭 보기 방식 */
  routineLayout: RoutineLayout;
  /** 디자인 스타일 */
  designStyle: DesignStyle;
}

export const APP_SETTINGS_KEY = 'daily-routine-app:app-settings';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  themeMode: 'system',
  haptics: true,
  routineLayout: 'card',
  designStyle: 'flat',
};

function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark';
}

/**
 * 저장된 설정을 읽는다. 없거나 깨졌으면 그 항목만 기본값으로 둔다.
 * 예전 버전이 저장한 `accent`(포인트 색)는 이제 쓰지 않으므로 그냥 버린다.
 */
export async function loadAppSettings(): Promise<AppSettings> {
  try {
    const raw = await AsyncStorage.getItem(APP_SETTINGS_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return DEFAULT_APP_SETTINGS;

    const candidate = parsed as Partial<AppSettings>;
    return {
      themeMode: isThemeMode(candidate.themeMode)
        ? candidate.themeMode
        : DEFAULT_APP_SETTINGS.themeMode,
      haptics:
        typeof candidate.haptics === 'boolean' ? candidate.haptics : DEFAULT_APP_SETTINGS.haptics,
      routineLayout:
        candidate.routineLayout === 'list' || candidate.routineLayout === 'card'
          ? candidate.routineLayout
          : DEFAULT_APP_SETTINGS.routineLayout,
      designStyle:
        candidate.designStyle === 'neu' || candidate.designStyle === 'flat'
          ? candidate.designStyle
          : DEFAULT_APP_SETTINGS.designStyle,
    };
  } catch (error) {
    console.warn('[settings] 설정을 읽지 못했습니다. 기본값으로 시작합니다.', error);
    return DEFAULT_APP_SETTINGS;
  }
}

export async function saveAppSettings(settings: AppSettings): Promise<void> {
  await AsyncStorage.setItem(APP_SETTINGS_KEY, JSON.stringify(settings));
}

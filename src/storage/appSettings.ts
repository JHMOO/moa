import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * 앱 설정 — 포인트 색상 · 테마 · 햅틱.
 *
 * - 포인트 색상: `+` FAB, 스위치·선택 강조, 오늘 표시 점처럼 테마의 `tint`를 쓰는
 *   모든 곳에 그대로 반영된다 (`src/theme.tsx`).
 * - 테마: 시스템(아이폰 설정을 따름) / 라이트 / 다크.
 * - 햅틱: 체크할 때 가볍게 울리는 진동.
 *
 * 두 값 모두 AsyncStorage에 저장하고, 앱을 켤 때 읽어서 바로 적용한다.
 */

export type ThemeMode = 'system' | 'light' | 'dark';

export const THEME_MODE_OPTIONS: ReadonlyArray<{ key: ThemeMode; label: string }> = [
  { key: 'system', label: '시스템' },
  { key: 'light', label: '라이트' },
  { key: 'dark', label: '다크' },
];

export type AccentKey =
  | 'graphite'
  | 'grey'
  | 'brown'
  | 'red'
  | 'orange'
  | 'amber'
  | 'green'
  | 'teal'
  | 'blue'
  | 'indigo'
  | 'purple'
  | 'pink';

export interface AccentColor {
  key: AccentKey;
  /** 스와치 접근성 라벨 */
  label: string;
  /** 라이트 테마의 포인트 색 */
  light: string;
  /** 다크 테마의 포인트 색 */
  dark: string;
  /** 포인트 색 위에 얹는 글자·아이콘 색 */
  onLight: string;
  onDark: string;
}

/**
 * 포인트 색 12가지 — 설정 화면의 동그란 스와치 순서와 같다.
 * 라이트/다크 모두에서 읽히도록 다크 테마는 한 단계 밝은 색을 쓴다.
 */
export const ACCENT_COLORS: ReadonlyArray<AccentColor> = [
  { key: 'graphite', label: '블랙', light: '#111111', dark: '#F2F0EC', onLight: '#FFFFFF', onDark: '#111111' },
  { key: 'grey', label: '그레이', light: '#8E8E93', dark: '#B5B1A9', onLight: '#FFFFFF', onDark: '#111111' },
  { key: 'brown', label: '브라운', light: '#A2845E', dark: '#C6A97F', onLight: '#FFFFFF', onDark: '#111111' },
  { key: 'red', label: '레드', light: '#FF3B30', dark: '#FF6B61', onLight: '#FFFFFF', onDark: '#FFFFFF' },
  { key: 'orange', label: '오렌지', light: '#FF9500', dark: '#FFB340', onLight: '#FFFFFF', onDark: '#111111' },
  { key: 'amber', label: '앰버', light: '#E3A008', dark: '#F0B429', onLight: '#FFFFFF', onDark: '#111111' },
  { key: 'green', label: '그린', light: '#34C759', dark: '#4CD964', onLight: '#FFFFFF', onDark: '#111111' },
  { key: 'teal', label: '틸', light: '#30B0C7', dark: '#4FC8DD', onLight: '#FFFFFF', onDark: '#111111' },
  { key: 'blue', label: '블루', light: '#0A84FF', dark: '#3D9BFF', onLight: '#FFFFFF', onDark: '#111111' },
  { key: 'indigo', label: '인디고', light: '#5E5CE6', dark: '#7C7AFF', onLight: '#FFFFFF', onDark: '#111111' },
  { key: 'purple', label: '퍼플', light: '#BF5AF2', dark: '#CB79F7', onLight: '#FFFFFF', onDark: '#111111' },
  { key: 'pink', label: '핑크', light: '#FF2D55', dark: '#FF5C7C', onLight: '#FFFFFF', onDark: '#111111' },
];

const ACCENT_KEYS = ACCENT_COLORS.map((accent) => accent.key);

const ACCENT_BY_KEY: Record<AccentKey, AccentColor> = ACCENT_COLORS.reduce(
  (table, accent) => {
    table[accent.key] = accent;
    return table;
  },
  {} as Record<AccentKey, AccentColor>,
);

/** 키로 포인트 색 정의를 찾는다 (모르는 키면 기본값) */
export function accentColor(key: AccentKey): AccentColor {
  return ACCENT_BY_KEY[key] ?? ACCENT_BY_KEY.amber;
}

export interface AppSettings {
  /** 앱 포인트 색상 */
  accent: AccentKey;
  /** 시스템 | 라이트 | 다크 */
  themeMode: ThemeMode;
  /** 체크할 때 햅틱 진동 */
  haptics: boolean;
}

export const APP_SETTINGS_KEY = 'daily-routine-app:app-settings';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  accent: 'amber',
  themeMode: 'system',
  haptics: true,
};

function isAccentKey(value: unknown): value is AccentKey {
  return typeof value === 'string' && ACCENT_KEYS.includes(value as AccentKey);
}

function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark';
}

/** 저장된 설정을 읽는다. 없거나 깨졌으면 그 항목만 기본값으로 둔다. */
export async function loadAppSettings(): Promise<AppSettings> {
  try {
    const raw = await AsyncStorage.getItem(APP_SETTINGS_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return DEFAULT_APP_SETTINGS;

    const candidate = parsed as Partial<AppSettings>;
    return {
      accent: isAccentKey(candidate.accent) ? candidate.accent : DEFAULT_APP_SETTINGS.accent,
      themeMode: isThemeMode(candidate.themeMode)
        ? candidate.themeMode
        : DEFAULT_APP_SETTINGS.themeMode,
      haptics:
        typeof candidate.haptics === 'boolean' ? candidate.haptics : DEFAULT_APP_SETTINGS.haptics,
    };
  } catch (error) {
    console.warn('[settings] 설정을 읽지 못했습니다. 기본값으로 시작합니다.', error);
    return DEFAULT_APP_SETTINGS;
  }
}

export async function saveAppSettings(settings: AppSettings): Promise<void> {
  await AsyncStorage.setItem(APP_SETTINGS_KEY, JSON.stringify(settings));
}

import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  DEFAULT_HEALTH_SYNC,
  normalizeHealthSync,
  type HealthSyncSettings,
} from '../utils/healthSync';

/**
 * 앱 설정 — 테마 · 루틴 보기 · 햅틱 · 건강 앱 연동(기록 보내기) · 마지막 백업.
 *
 * - 테마: 시스템(아이폰 설정을 따름) / 라이트 / 다크.
 * - 햅틱: 체크할 때 가볍게 울리는 진동.
 * - 건강 앱 연동: 물·카페인·마음챙김마다 켜짐 + 연결한 루틴 (utils/healthSync.ts).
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
 * 앱 포인트 컬러 — Apple HIG 의 플랫 시스템 블루.
 * 라이트는 `#007AFF`, 다크는 한 단계 밝은 `#0A84FF` (iOS 기본 앱 컨트롤과 같은 값).
 */
export const POINT_COLOR = {
  /** 라이트 테마 — #007AFF */
  light: '#007AFF',
  /** 다크 테마 — #0A84FF */
  dark: '#0A84FF',
  /** 포인트 색 위에 얹는 글자·아이콘 색 */
  onLight: '#FFFFFF',
  onDark: '#FFFFFF',
} as const;

/** 루틴 탭 보기 방식 — 카드(3열 그리드, 기본) | 리스트 */
export type RoutineLayout = 'card' | 'list';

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
  /** 건강 앱에 기록 보내기 — 항목마다 켜짐 + 연결한 루틴 */
  healthSync: HealthSyncSettings;
  /** 마지막으로 백업을 내보낸 시각 (epoch ms) — 모르면 null */
  lastBackupAt: number | null;
}

export const APP_SETTINGS_KEY = 'daily-routine-app:app-settings';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  themeMode: 'system',
  haptics: true,
  routineLayout: 'card',
  healthSync: DEFAULT_HEALTH_SYNC,
  lastBackupAt: null,
};

function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark';
}

/**
 * 저장된 설정을 읽는다. 없거나 깨졌으면 그 항목만 기본값으로 둔다.
 * 예전 버전이 저장한 `accent`(포인트 색)·`designStyle`(뉴모피즘, v1.2.17에서 없앰)은
 * 이제 쓰지 않으므로 그냥 버린다 (다음 저장 때 빠진다).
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
      healthSync: normalizeHealthSync(candidate.healthSync),
      lastBackupAt:
        typeof candidate.lastBackupAt === 'number' && Number.isFinite(candidate.lastBackupAt)
          ? candidate.lastBackupAt
          : null,
    };
  } catch (error) {
    console.warn('[settings] 설정을 읽지 못했습니다. 기본값으로 시작합니다.', error);
    return DEFAULT_APP_SETTINGS;
  }
}

export async function saveAppSettings(settings: AppSettings): Promise<void> {
  await AsyncStorage.setItem(APP_SETTINGS_KEY, JSON.stringify(settings));
}

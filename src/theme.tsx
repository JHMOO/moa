import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { withAlpha } from './constants/emojiPalette';
import {
  DEFAULT_APP_SETTINGS,
  accentColor,
  type AccentKey,
  type ThemeMode,
} from './storage/appSettings';

/**
 * 미니멀 팔레트 — 따뜻한 오프화이트 / 딥 다크.
 *
 * 유리 카드·블러·그라디언트·그림자를 모두 걷어내고,
 *  - 바탕: 라이트 `#FAF9F6` / 다크 `#111111`
 *  - 항목 구분: 1px 헤어라인(`separator`)
 *  - 강조: 루틴 이모지의 포인트 컬러 + 사용자가 고른 앱 포인트 색(`tint`)
 * 만 남긴다. 화면 코드는 항상 `useTheme()`의 colors만 쓴다.
 *
 * 테마(시스템·라이트·다크)와 포인트 색은 설정 탭에서 고르고,
 * `ThemeProvider`가 그 값을 모든 화면에 내려 준다.
 */
export interface ThemeColors {
  /** 화면 바탕 */
  background: string;
  /** 카드 대신 쓰는 아주 얕은 면 (떠 있는 탭바·모달 바닥) */
  surface: string;
  /** 입력·칩·세그먼트 트랙처럼 한 단계 들어간 면 */
  fill: string;

  /** 기본 글자 */
  label: string;
  /** 보조 글자 */
  secondaryLabel: string;
  /** 3순위 글자 (요일, 힌트, 미래 날짜) */
  tertiaryLabel: string;

  /** 행 사이 1px 헤어라인 */
  separator: string;
  /** 동그라미·입력 테두리 */
  hairline: string;

  /** 앱 포인트 색 (플로팅 + 버튼·스위치·오늘 점) */
  tint: string;
  /** 포인트 색의 연한 배경 */
  tintSoft: string;
  /** 포인트 색 위 글자 */
  onTint: string;
  /** 삭제 등 위험 동작 */
  danger: string;
  /** 아직 채우지 않은 칸 */
  track: string;

  /** 위젯 미리보기 바탕 */
  widget: string;
  /** 위젯 안쪽 블록 */
  widgetFill: string;
  /** 위젯 테두리 */
  widgetBorder: string;
}

/** 포인트 색을 뺀 나머지 — 라이트/다크 각각 고정 */
type BasePalette = Omit<ThemeColors, 'tint' | 'tintSoft' | 'onTint'>;

const lightBase: BasePalette = {
  background: '#FAF9F6',
  surface: '#FFFFFF',
  fill: '#F1EFE9',

  label: '#111111',
  secondaryLabel: '#7A756C',
  tertiaryLabel: '#ACA69C',

  separator: '#E7E3DA',
  hairline: '#D8D2C7',

  danger: '#E5484D',
  track: '#EFECE6',

  widget: '#FFFFFF',
  widgetFill: '#F4F2ED',
  widgetBorder: '#E9E5DD',
};

const darkBase: BasePalette = {
  background: '#111111',
  surface: '#1B1B1B',
  fill: '#1F1F1F',

  label: '#F4F2EE',
  secondaryLabel: '#9B968D',
  tertiaryLabel: '#66625B',

  separator: '#262626',
  hairline: '#3A3A3A',

  danger: '#FF6B61',
  track: '#262626',

  widget: '#191919',
  widgetFill: '#232323',
  widgetBorder: '#2B2B2B',
};

/** 포인트 색을 입힌 팔레트 하나 */
function buildColors(accent: AccentKey, isDark: boolean): ThemeColors {
  const base = isDark ? darkBase : lightBase;
  const swatch = accentColor(accent);
  const tint = isDark ? swatch.dark : swatch.light;
  return {
    ...base,
    tint,
    tintSoft: withAlpha(tint, isDark ? 0.18 : 0.14),
    onTint: isDark ? swatch.onDark : swatch.onLight,
  };
}

/** 기본(앰버) 팔레트 — 테마와 무관하게 색만 볼 때 쓴다 */
export const palettes = {
  light: buildColors('amber', false),
  dark: buildColors('amber', true),
} as const;

interface ThemePrefs {
  mode: ThemeMode;
  accent: AccentKey;
}

const ThemeContext = createContext<ThemePrefs>({
  mode: DEFAULT_APP_SETTINGS.themeMode,
  accent: DEFAULT_APP_SETTINGS.accent,
});

/** 설정 탭에서 고른 테마·포인트 색을 앱 전체에 내려 준다 */
export function ThemeProvider({
  mode,
  accent,
  children,
}: {
  mode: ThemeMode;
  accent: AccentKey;
  children: ReactNode;
}) {
  const value = useMemo<ThemePrefs>(() => ({ mode, accent }), [mode, accent]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** 화면·컴포넌트에서 쓰는 색과 지금 다크인지 */
export function useTheme(): { colors: ThemeColors; isDark: boolean } {
  const { mode, accent } = useContext(ThemeContext);
  const scheme = useColorScheme();
  const isDark = mode === 'system' ? scheme === 'dark' : mode === 'dark';
  const colors = useMemo(() => buildColors(accent, isDark), [accent, isDark]);
  return { colors, isDark };
}

/** 여러 화면에서 함께 쓰는 모서리 반경 */
export const RADIUS = {
  card: 16,
  tile: 14,
  row: 12,
  pill: 999,
} as const;

/** 화면 가장자리 여백 */
export const SCREEN_PADDING = 18;

/** 플로팅 탭바 (화면 아래 여백 계산용) */
export const TAB_BAR_HEIGHT = 54;
/** 탭바와 화면 아래 사이 */
export const TAB_BAR_GAP = 12;
/** 탭바 위로 띄우는 + 버튼과 탭바 사이 */
export const FAB_GAP = 12;

/** 오른쪽 아래 동그란 + 버튼 */
export const FAB_SIZE = 56;

/** 탭바의 아래 좌표 */
export function tabBarBottom(bottomInset: number): number {
  return Math.max(bottomInset, 10) + TAB_BAR_GAP;
}

/** + 버튼의 아래 좌표 — 탭바 바로 위 */
export function fabBottom(bottomInset: number): number {
  return tabBarBottom(bottomInset) + TAB_BAR_HEIGHT + FAB_GAP;
}

/**
 * 화면 목록이 탭바·+ 버튼에 가리지 않도록 주는 아래 여백.
 * + 버튼이 탭바 위로 올라온 만큼 더 넉넉히 준다.
 */
export function floatingBottomPadding(bottomInset: number): number {
  return fabBottom(bottomInset) + FAB_SIZE + 18;
}

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { withAlpha } from './constants/emojiPalette';
import { DEFAULT_APP_SETTINGS, POINT_COLOR, type ThemeMode } from './storage/appSettings';

/**
 * Apple HIG 플랫 팔레트 — iOS 기본 앱(건강·미리알림·스크린 타임)의 시스템 컬러.
 *
 * 유리 카드·블러·그라디언트·글로우·장식 테두리를 쓰지 않고, iOS 기본 앱처럼
 *  - 바탕: 다크 `#000000` / 라이트 `#F2F2F7` (systemGroupedBackground)
 *  - 카드·시트: 다크 `#1C1C1E` / 라이트 `#FFFFFF` (secondarySystemGroupedBackground)
 *  - 한 단계 들어간 면(입력·칩·트랙): 다크 `#2C2C2E` / 라이트 `#E5E5EA`
 *  - 구분선: 0.5pt `#38383A` (다크) / `#D8D8DC` (라이트)
 *  - 강조: 플랫 시스템 블루 `#0A84FF` (다크) / `#007AFF` (라이트)
 * 만 쓴다. 화면 코드는 항상 `useTheme()`의 colors만 쓴다.
 *
 * 테마(시스템·라이트·다크)는 설정 탭에서 고르고, 포인트 컬러는
 * 아이콘의 파랑(`POINT_COLOR`)으로 고정이다. `ThemeProvider`가 테마를
 * 모든 화면에 내려 준다.
 */
export interface ThemeColors {
  /** 화면 바탕 */
  background: string;
  /** 그룹 카드·모달·탭바 면 */
  surface: string;
  /** 입력·칩·세그먼트 트랙처럼 한 단계 들어간 면 */
  fill: string;

  /** 기본 글자 */
  label: string;
  /** 보조 글자 */
  secondaryLabel: string;
  /** 3순위 글자 (요일, 힌트, 미래 날짜) */
  tertiaryLabel: string;

  /** 행 사이 0.5pt 헤어라인 */
  separator: string;
  /** 동그라미·입력 테두리 */
  hairline: string;

  /** 앱 포인트 컬러 (플로팅 + 버튼·스위치·오늘 점) — 시스템 블루 */
  tint: string;
  /** 포인트 색의 연한 배경 */
  tintSoft: string;
  /** 포인트 색 위 글자 */
  onTint: string;
  /** 삭제 등 위험 동작 */
  danger: string;
  /** 좋아진 값 (달성률 '지난주보다 +N%p') — 시스템 그린 */
  success: string;
  /** 주의 — 켜 놓고 아직 덜 정한 것 (설정 '루틴을 연결해 주세요') — 시스템 오렌지 */
  warning: string;
  /** 아직 채우지 않은 칸·차트 트랙 */
  track: string;

  /** 세그먼트 컨트롤 트랙과 고른 칸(썸) */
  segmentTrack: string;
  segmentThumb: string;
  /** 도트 매트릭스의 빈 점 — 카드 면보다 또렷하게 */
  dotEmpty: string;
  /** 진행 링의 빈 부분 */
  ringTrack: string;

  /** 위젯 미리보기 바탕 */
  widget: string;
  /** 위젯 안쪽 블록 */
  widgetFill: string;
  /** 위젯 테두리 */
  widgetBorder: string;
}

/** 포인트 색을 뺀 나머지 — 라이트/다크 각각 고정 */
type BasePalette = Omit<ThemeColors, 'tint' | 'tintSoft' | 'onTint' | 'ringTrack'>;

const lightBase: BasePalette = {
  background: '#F2F2F7',
  surface: '#FFFFFF',
  fill: '#E5E5EA',

  label: '#000000',
  secondaryLabel: '#636366',
  tertiaryLabel: '#8E8E93',

  separator: '#D8D8DC',
  hairline: '#C6C6C8',

  danger: '#FF3B30',
  success: '#34C759',
  warning: '#FF9500',
  track: '#E5E5EA',

  segmentTrack: 'rgba(118,118,128,0.12)',
  segmentThumb: '#FFFFFF',
  dotEmpty: '#C7C7CC',

  widget: '#FFFFFF',
  widgetFill: '#F2F2F7',
  widgetBorder: '#E5E5EA',
};

/**
 * 다크 테마 — iOS 다크 모드의 시스템 컬러 그대로.
 * 바탕은 순수 블랙(#000000), 카드는 한 톤 올린 #1C1C1E(secondarySystemGroupedBackground),
 * 입력·트랙은 #2C2C2E(tertiarySystemFill), 구분선은 #38383A.
 */
const darkBase: BasePalette = {
  background: '#000000',
  surface: '#1C1C1E',
  fill: '#2C2C2E',

  label: '#FFFFFF',
  secondaryLabel: '#AEAEB2',
  tertiaryLabel: '#8E8E93',

  separator: '#38383A',
  hairline: '#48484A',

  danger: '#FF453A',
  success: '#30D158',
  warning: '#FF9F0A',
  track: '#2C2C2E',

  segmentTrack: 'rgba(118,118,128,0.24)',
  segmentThumb: '#636366',
  dotEmpty: '#3A3A3C',

  widget: '#1C1C1E',
  widgetFill: '#2C2C2E',
  widgetBorder: '#3A3A3C',
};

/** 앱 포인트 컬러(시스템 블루)를 입힌 팔레트 하나 */
function buildColors(isDark: boolean): ThemeColors {
  const base = isDark ? darkBase : lightBase;
  const tint = isDark ? POINT_COLOR.dark : POINT_COLOR.light;
  return {
    ...base,
    tint,
    tintSoft: withAlpha(tint, isDark ? 0.18 : 0.12),
    onTint: isDark ? POINT_COLOR.onDark : POINT_COLOR.onLight,
    ringTrack: withAlpha(tint, isDark ? 0.24 : 0.16),
  };
}

const ThemeContext = createContext<ThemeMode>(DEFAULT_APP_SETTINGS.themeMode);

/** 설정 탭에서 고른 테마를 앱 전체에 내려 준다 (포인트 컬러는 고정) */
export function ThemeProvider({ mode, children }: { mode: ThemeMode; children: ReactNode }) {
  return <ThemeContext.Provider value={mode}>{children}</ThemeContext.Provider>;
}

/** 화면·컴포넌트에서 쓰는 색과 지금 다크인지 */
export function useTheme(): { colors: ThemeColors; isDark: boolean } {
  const mode = useContext(ThemeContext);
  const scheme = useColorScheme();
  const isDark = mode === 'system' ? scheme === 'dark' : mode === 'dark';
  return useMemo(() => ({ colors: buildColors(isDark), isDark }), [isDark]);
}

/** 여러 화면에서 함께 쓰는 모서리 반경 (iOS inset grouped 기준) */
export const RADIUS = {
  card: 16,
  tile: 14,
  row: 12,
  pill: 999,
} as const;

/** 화면 가장자리 여백 */
export const SCREEN_PADDING = 18;

/**
 * 폼 화면(루틴 추가/수정 · 설정)의 여백 — 두 화면이 같은 값만 쓴다 (2027-01-02 사용자 승인 시안).
 *
 *   화면 바깥 18 · 카드 안 16(가로·세로) · 섹션 제목 → 카드 10 · 카드 → 다음 섹션 제목 26 ·
 *   목록 한 줄 52 (구분선은 양쪽 16 들여서) · 작은 라벨 → 컨트롤 8 · 한 카드 안 컨트롤 묶음 사이 16 + 구분선
 */
export const SPACE = {
  /** 화면 가장자리 (= SCREEN_PADDING) */
  screen: SCREEN_PADDING,
  /** 카드 안쪽 여백 — 가로·세로 */
  cardInset: 16,
  /** 섹션 제목(20pt) → 그 카드 */
  titleToCard: 10,
  /** 카드 → 다음 섹션 제목 */
  sectionGap: 26,
  /** 큰 제목 머리글 → 첫 내용 */
  headerToContent: 16,
  /** 목록 한 줄 높이 */
  row: 52,
  /** 제목 + 설명 두 줄짜리 목록 한 줄 */
  rowTall: 64,
  /** 작은 라벨(12pt) → 그 컨트롤 */
  labelToControl: 8,
  /** 한 카드 안 컨트롤 묶음 사이 (가운데에 구분선) */
  group: 16,
  /** 나란한 타일·버튼·칸 사이 */
  gap: 10,
  /** 작은 칸(이모지·요일·단위 칩) 사이 */
  cell: 6,
} as const;

/** 폼 화면 카드 모서리 */
export const FORM_CARD_RADIUS = 20;

/** 0.5pt 구분선 — iOS inset grouped 의 헤어라인 */
export const HAIRLINE = 0.5;

/** 플로팅 탭바 (화면 아래 여백 계산용) — 아이콘 + 라벨이 들어가는 액정 캡슐 높이 */
export const TAB_BAR_HEIGHT = 60;
/** 탭바와 화면 아래 사이 */
export const TAB_BAR_GAP = 12;
/** 오른쪽 아래 동그란 + 버튼 크기 */
export const FAB_SIZE = 60;
/** 탭바 캡슐과 + 버튼 사이 간격 */
export const FAB_GAP = 10;

/** 탭바의 아래 좌표 */
export function tabBarBottom(bottomInset: number): number {
  return Math.max(bottomInset, 10) + TAB_BAR_GAP;
}

/** + 버튼의 아래 좌표 — 탭바 캡슐 오른쪽에 나란히, 세로 가운데를 맞춘다 */
export function fabBottom(bottomInset: number): number {
  return tabBarBottom(bottomInset) + Math.round((TAB_BAR_HEIGHT - FAB_SIZE) / 2);
}

/**
 * 화면 목록이 탭바에 가리지 않도록 주는 아래 여백.
 * 탭바 캡슐 높이 + 여유. (+ 버튼은 탭바 옆이라 목록 위로 올라오지 않는다)
 */
export function floatingBottomPadding(bottomInset: number): number {
  return tabBarBottom(bottomInset) + TAB_BAR_HEIGHT + 18;
}

/**
 * '모아 YYYY 돌아보기'(1년 리캡) 색 — 이야기처럼 넘기는 전체 화면이라 라이트·다크 모두
 * 깊은 색 바탕 + 밝은 글자를 쓴다 (라이트는 한 톤 밝게). 슬라이드마다 바탕색이 다르다.
 */
export interface RecapPalette {
  /** 슬라이드 바탕 — 총 완료 · 꾸준왕 · 가장 빛난 달 · 완벽한 날 · 잔디 · 요약 */
  total: string;
  top: string;
  month: string;
  perfect: string;
  grass: string;
  summary: string;
  /** 요약 카드 면 */
  card: string;
  /** 글자 */
  ink: string;
  inkSecondary: string;
  inkTertiary: string;
  /** 진행 막대 트랙 · 빈 잔디 칸 */
  track: string;
  /** 강조 숫자 (꾸준왕 %) */
  accent: string;
  /** 흰 알약 버튼과 그 위 글자 */
  pill: string;
  pillInk: string;
  /** 보조 버튼 */
  button: string;
}

export function recapColors(isDark: boolean): RecapPalette {
  return {
    total: isDark ? '#0B1430' : '#13215A',
    top: isDark ? '#2A1A08' : '#3D260B',
    month: isDark ? '#0B2416' : '#0F3520',
    perfect: isDark ? '#22103A' : '#2F1854',
    grass: isDark ? '#07222A' : '#0B3340',
    summary: isDark ? '#0E0E12' : '#1A1B22',
    card: isDark ? '#1C1D26' : '#262834',
    ink: '#FFFFFF',
    inkSecondary: 'rgba(255,255,255,0.78)',
    inkTertiary: 'rgba(255,255,255,0.55)',
    track: 'rgba(255,255,255,0.18)',
    accent: '#FFB340',
    pill: '#FFFFFF',
    pillInk: '#111111',
    button: 'rgba(255,255,255,0.14)',
  };
}

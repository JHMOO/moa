import { useColorScheme } from 'react-native';

/**
 * Apple "Liquid Glass" 팔레트 (iOS 26 스타일).
 *
 * 화면 코드는 항상 `useTheme()`이 돌려주는 colors만 쓴다.
 *
 * 유리 질감은 세 겹으로 만든다.
 *  1) BlurView(뒤 배경 흐림)  → `src/components/Glass.tsx`
 *  2) `glassFill` 반투명 색 + 위에서 아래로 사라지는 `glassSheen`
 *  3) `glassBorder` 1px 반사 테두리 + 상단 `glassHighlight`
 *
 * 밀도를 높이면서도 항목 구분이 흐려지지 않도록
 * `separator`(행 구분선)와 `hairline`(항목 경계)을 또렷하게 따로 둔다.
 */
export interface ThemeColors {
  /** 화면 바탕 (그라디언트를 못 쓸 때의 단색 폴백) */
  background: string;
  /** 화면 배경 그라디언트 (위 → 아래) */
  backdrop: readonly [string, string, string];
  /** 배경에 띄우는 은은한 광원(오브) 색 */
  orbA: string;
  orbB: string;
  orbC: string;

  /** 유리 카드 위에 얹는 반투명 색 */
  glassFill: string;
  /** 조금 더 진한 유리 (탭바·시트·세그먼트) */
  glassFillStrong: string;
  /** 1px 반사 테두리 */
  glassBorder: string;
  /** 안쪽의 약한 테두리 */
  glassBorderSoft: string;
  /** 유리 상단의 빛나는 선 */
  glassHighlight: string;
  /** 유리 표면 광택 (위 → 아래) */
  glassSheen: readonly [string, string];
  /** 유리 아래쪽에 깔리는 그늘 (두께감) */
  glassShade: string;
  /** 유리 그림자 색 */
  glassShadow: string;

  /** 기본 글자 */
  label: string;
  /** 보조 글자 */
  secondaryLabel: string;
  /** 3순위 글자 (요일, 힌트) */
  tertiaryLabel: string;
  /** 행 사이 구분선 */
  separator: string;
  /** 항목 경계 (separator보다 또렷) */
  hairline: string;

  /** 강조색 */
  tint: string;
  /** 강조색의 연한 배경 */
  tintSoft: string;
  /** 완료 상태 색 */
  success: string;
  /** 완료 상태의 연한 배경 */
  successSoft: string;
  /** 진행바 트랙 · 아직 하지 않은 날의 사각박스 */
  track: string;
  /** 삭제 등 위험 동작 */
  danger: string;

  /** 위젯 미리보기 배경 (앱 유리보다 불투명한 실제 위젯 느낌) */
  widget: string;
  /** 위젯 안쪽 블록 */
  widgetFill: string;
  /** 위젯 테두리 */
  widgetBorder: string;
}

const light: ThemeColors = {
  background: '#E7EEFB',
  backdrop: ['#D5E5FF', '#EBD9FF', '#FFDCE7'],
  orbA: 'rgba(70, 140, 255, 0.62)',
  orbB: 'rgba(150, 100, 255, 0.50)',
  orbC: 'rgba(255, 105, 150, 0.34)',

  glassFill: 'rgba(255, 255, 255, 0.16)',
  glassFillStrong: 'rgba(255, 255, 255, 0.40)',
  glassBorder: 'rgba(255, 255, 255, 0.95)',
  glassBorderSoft: 'rgba(255, 255, 255, 0.55)',
  glassHighlight: 'rgba(255, 255, 255, 1)',
  glassSheen: ['rgba(255, 255, 255, 0.26)', 'rgba(255, 255, 255, 0.01)'],
  glassShade: 'rgba(20, 30, 70, 0.06)',
  glassShadow: 'rgba(23, 43, 99, 0.22)',

  label: '#0A0E1A',
  secondaryLabel: 'rgba(16, 24, 40, 0.64)',
  tertiaryLabel: 'rgba(16, 24, 40, 0.38)',
  separator: 'rgba(16, 24, 40, 0.13)',
  hairline: 'rgba(16, 24, 40, 0.22)',

  tint: '#0A84FF',
  tintSoft: 'rgba(10, 132, 255, 0.14)',
  success: '#0FA968',
  successSoft: 'rgba(15, 169, 104, 0.16)',
  track: 'rgba(16, 24, 40, 0.12)',
  danger: '#FF3B30',

  widget: 'rgba(255, 255, 255, 0.82)',
  widgetFill: 'rgba(16, 24, 40, 0.05)',
  widgetBorder: 'rgba(255, 255, 255, 0.92)',
};

const dark: ThemeColors = {
  background: '#05060C',
  backdrop: ['#070C1A', '#0B1024', '#150B20'],
  orbA: 'rgba(37, 99, 235, 0.55)',
  orbB: 'rgba(124, 58, 237, 0.50)',
  orbC: 'rgba(236, 72, 153, 0.34)',

  glassFill: 'rgba(255, 255, 255, 0.06)',
  glassFillStrong: 'rgba(255, 255, 255, 0.12)',
  glassBorder: 'rgba(255, 255, 255, 0.34)',
  glassBorderSoft: 'rgba(255, 255, 255, 0.16)',
  glassHighlight: 'rgba(255, 255, 255, 0.65)',
  glassSheen: ['rgba(255, 255, 255, 0.18)', 'rgba(255, 255, 255, 0)'],
  glassShade: 'rgba(255, 255, 255, 0.05)',
  glassShadow: 'rgba(0, 0, 0, 0.7)',

  label: '#FFFFFF',
  secondaryLabel: 'rgba(235, 235, 245, 0.64)',
  tertiaryLabel: 'rgba(235, 235, 245, 0.38)',
  separator: 'rgba(235, 235, 245, 0.14)',
  hairline: 'rgba(235, 235, 245, 0.26)',

  tint: '#4DA3FF',
  tintSoft: 'rgba(77, 163, 255, 0.18)',
  success: '#32D583',
  successSoft: 'rgba(50, 213, 131, 0.18)',
  track: 'rgba(235, 235, 245, 0.14)',
  danger: '#FF6B61',

  widget: 'rgba(28, 28, 30, 0.92)',
  widgetFill: 'rgba(255, 255, 255, 0.08)',
  widgetBorder: 'rgba(255, 255, 255, 0.18)',
};

export const palettes = { light, dark } as const;

export function useTheme(): { colors: ThemeColors; isDark: boolean } {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  return { colors: isDark ? dark : light, isDark };
}

/** 여러 화면에서 함께 쓰는 모서리 반경 */
export const RADIUS = {
  card: 20,
  row: 14,
  chip: 12,
  widget: 24,
  pill: 999,
} as const;

/** 화면 가장자리 여백 — 한 화면에 더 많이 보이도록 18 → 14로 줄였다. */
export const SCREEN_PADDING = 14;

/** 플로팅 탭바가 차지하는 높이 (화면 아래 여백 계산용) */
export const TAB_BAR_HEIGHT = 58;
export const TAB_BAR_GAP = 10;

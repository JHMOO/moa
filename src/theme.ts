import { useColorScheme } from 'react-native';

/**
 * Apple HIG 기반 "리퀴드 글래스(Liquid Glass)" 팔레트.
 *
 * HIG › Materials 는 유리 재질을 **반투명하게 뒤를 비추는 표면**으로 정의한다.
 * 그래서 이 팔레트는 두 가지를 함께 맞춘다.
 *  - 배경: 유리가 굴절·블러할 대상이 있어야 한다. 보라·핑크 없이
 *    시원한 하늘·아이스블루 톤의 깊이 있는 그라디언트와, 절제된 블루/실버 광원을 깐다.
 *    (라이트: 아이스 화이트 → 스카이 → 딥 블루그레이 / 다크: 딥 네이비-슬레이트)
 *  - 카드: 불투명도를 0.46~0.62로 낮춘 진짜 반투명 프로스트 글래스.
 *    BlurView(45~55) + 상단·좌측 1px 빛 반사(specular rim) + 안쪽 글로우 + 부드러운 그림자.
 *
 * 화면 코드는 항상 `useTheme()`이 돌려주는 colors만 쓴다.
 * 밀도를 높이면서도 항목 구분이 흐려지지 않도록
 * `separator`(행 구분선)와 `hairline`(항목 경계)을 또렷하게 따로 둔다.
 */
export interface ThemeColors {
  /** 화면 바탕 (그라디언트를 못 쓸 때의 단색 폴백) */
  background: string;
  /** 화면 배경 그라디언트 (위 → 아래) — 유리가 비출 깊이를 만든다 */
  backdrop: readonly [string, string, string, string];
  /** 배경 위쪽에 아주 옅게 깔리는 빛 */
  backdropLight: string;
  /** 배경 아래쪽에 깔리는 짙은 그늘 (아래로 갈수록 깊어지는 느낌) */
  backdropShade: string;
  /** 배경 광원(오브) 색 — 블루 / 실버 / 아이스. 보라·핑크는 쓰지 않는다 */
  backdropOrbs: readonly [string, string, string];

  /** 유리 카드 위에 얹는 반투명 프로스트 색 (라이트 0.52 / 다크 0.52) */
  glassFill: string;
  /** 조금 더 진한 유리 (탭바·시트·세그먼트) */
  glassFillStrong: string;
  /** 1px 실루엣 테두리 (차분한 쿨그레이 톤) */
  glassBorder: string;
  /** 테두리 안쪽의 밝은 베벨선 */
  glassBorderSoft: string;
  /** 유리 상단의 빛나는 선 */
  glassHighlight: string;
  /** 상단·좌측 1px 빛 반사 (specular rim) */
  glassRim: string;
  /** 빛 반사가 아래로 사라지는 톤 */
  glassRimSoft: string;
  /** 유리 표면 안쪽의 은은한 글로우 */
  glassInnerGlow: string;
  /** 유리 표면 광택 (위 → 아래) */
  glassSheen: readonly [string, string];
  /** 유리 아래쪽에 깔리는 그늘 (두께감) */
  glassShade: string;
  /** 유리 그림자 색 (부드러운 확산) */
  glassShadow: string;
  /** 강조 카드 하단에만 얹는 아주 약한 블루 틴트 (위 → 아래) */
  glassTint: readonly [string, string];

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
  /** 주요 CTA 그라디언트 (위 → 아래) */
  tintGradient: readonly [string, string];
  /** 주요 CTA 그림자 */
  tintShadow: string;
  /** 주요 CTA 글자 */
  onTint: string;
  /** 완료 상태 색 */
  success: string;
  /** 완료 상태의 연한 배경 */
  successSoft: string;
  /** 진행바 트랙 · 아직 하지 않은 날의 사각박스 */
  track: string;
  /** 삭제 등 위험 동작 */
  danger: string;

  /** 위젯 미리보기 배경 (앱 유리보다 살짝 더 불투명한 위젯 재질) */
  widget: string;
  /** 위젯 안쪽 블록 */
  widgetFill: string;
  /** 위젯 테두리 */
  widgetBorder: string;
}

const light: ThemeColors = {
  background: '#DCE9F8',
  backdrop: ['#F5FAFF', '#E3F0FE', '#CADDF4', '#B4CAE6'],
  backdropLight: 'rgba(255, 255, 255, 0.92)',
  backdropShade: 'rgba(52, 84, 132, 0.18)',
  backdropOrbs: ['#5A9BFF', '#FFFFFF', '#7CC8E8'],

  glassFill: 'rgba(255, 255, 255, 0.52)',
  glassFillStrong: 'rgba(255, 255, 255, 0.62)',
  glassBorder: 'rgba(124, 156, 198, 0.34)',
  glassBorderSoft: 'rgba(255, 255, 255, 0.72)',
  glassHighlight: 'rgba(255, 255, 255, 0.96)',
  glassRim: 'rgba(255, 255, 255, 0.95)',
  glassRimSoft: 'rgba(255, 255, 255, 0.34)',
  glassInnerGlow: 'rgba(255, 255, 255, 0.30)',
  glassSheen: ['rgba(255, 255, 255, 0.42)', 'rgba(255, 255, 255, 0.04)'],
  glassShade: 'rgba(34, 64, 108, 0.10)',
  glassShadow: 'rgba(32, 62, 108, 0.20)',
  glassTint: ['rgba(90, 150, 255, 0)', 'rgba(90, 150, 255, 0.12)'],

  label: '#0A1424',
  secondaryLabel: 'rgba(12, 26, 46, 0.62)',
  tertiaryLabel: 'rgba(12, 26, 46, 0.40)',
  separator: 'rgba(12, 26, 46, 0.11)',
  hairline: 'rgba(12, 26, 46, 0.20)',

  tint: '#2E6FF2',
  tintSoft: 'rgba(90, 150, 255, 0.14)',
  tintGradient: ['#5A96FF', '#2E6FF2'],
  tintShadow: 'rgba(46, 111, 242, 0.32)',
  onTint: '#FFFFFF',
  success: '#0FA968',
  successSoft: 'rgba(15, 169, 104, 0.14)',
  track: 'rgba(12, 26, 46, 0.10)',
  danger: '#F04452',

  widget: 'rgba(250, 253, 255, 0.80)',
  widgetFill: 'rgba(12, 26, 46, 0.05)',
  widgetBorder: 'rgba(124, 156, 198, 0.32)',
};

const dark: ThemeColors = {
  background: '#070D18',
  backdrop: ['#0A1322', '#0C1B2E', '#102439', '#0A1728'],
  backdropLight: 'rgba(120, 170, 235, 0.16)',
  backdropShade: 'rgba(0, 0, 0, 0.38)',
  backdropOrbs: ['#3470CD', '#96BEF0', '#2E96BE'],

  glassFill: 'rgba(20, 32, 50, 0.52)',
  glassFillStrong: 'rgba(26, 40, 60, 0.64)',
  glassBorder: 'rgba(255, 255, 255, 0.14)',
  glassBorderSoft: 'rgba(255, 255, 255, 0.09)',
  glassHighlight: 'rgba(255, 255, 255, 0.22)',
  glassRim: 'rgba(255, 255, 255, 0.38)',
  glassRimSoft: 'rgba(255, 255, 255, 0.10)',
  glassInnerGlow: 'rgba(130, 180, 240, 0.10)',
  glassSheen: ['rgba(255, 255, 255, 0.10)', 'rgba(255, 255, 255, 0.01)'],
  glassShade: 'rgba(0, 0, 0, 0.22)',
  glassShadow: 'rgba(0, 0, 0, 0.55)',
  glassTint: ['rgba(90, 150, 255, 0)', 'rgba(90, 150, 255, 0.12)'],

  label: '#F2F6FC',
  secondaryLabel: 'rgba(224, 233, 247, 0.64)',
  tertiaryLabel: 'rgba(224, 233, 247, 0.38)',
  separator: 'rgba(224, 233, 247, 0.10)',
  hairline: 'rgba(224, 233, 247, 0.18)',

  tint: '#6FA8FF',
  tintSoft: 'rgba(111, 168, 255, 0.18)',
  tintGradient: ['#5F9BFF', '#2F6FF0'],
  tintShadow: 'rgba(0, 0, 0, 0.45)',
  onTint: '#FFFFFF',
  success: '#32D583',
  successSoft: 'rgba(50, 213, 131, 0.16)',
  track: 'rgba(224, 233, 247, 0.12)',
  danger: '#FF6B61',

  widget: 'rgba(22, 32, 46, 0.86)',
  widgetFill: 'rgba(255, 255, 255, 0.06)',
  widgetBorder: 'rgba(255, 255, 255, 0.10)',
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

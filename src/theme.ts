import { useColorScheme } from 'react-native';

/**
 * 토스 스타일 "맑은 글래스" 팔레트.
 *
 * 레퍼런스(토스 3D 목업)의 톤을 그대로 옮겼다.
 *  - 배경: 보라·핑크·시안 그라디언트와 큰 광원(오브)을 걷어내고
 *    아주 은은한 쿨그레이/아이스 화이트 한 방향 그라디언트만 남긴다.
 *  - 카드: 깨끗한 반투명 밀키 화이트(라이트 0.85 / 다크 0.84) + 얇고 선명한 1px 테두리
 *    + 부드럽게 퍼지는 그림자. 아래쪽에만 아주 약한 블루 틴트를 포인트로 얹는다.
 *  - 컨트롤: 주요 CTA·활성 탭·활성 세그먼트는 부드러운 블루 그라디언트(#5A96FF → #2E6FF2),
 *    보조 버튼은 맑은 아이스/화이트 글래스 + 얇은 테두리.
 *
 * 화면 코드는 항상 `useTheme()`이 돌려주는 colors만 쓴다.
 * 밀도를 높이면서도 항목 구분이 흐려지지 않도록
 * `separator`(행 구분선)와 `hairline`(항목 경계)을 또렷하게 따로 둔다.
 */
export interface ThemeColors {
  /** 화면 바탕 (그라디언트를 못 쓸 때의 단색 폴백) */
  background: string;
  /** 화면 배경 그라디언트 (위 → 아래) */
  backdrop: readonly [string, string, string];
  /** 배경 위쪽에 아주 옅게 깔리는 빛 (오브 대신 쓰는 부드러운 광) */
  backdropLight: string;

  /** 유리 카드 위에 얹는 반투명 밀키 색 */
  glassFill: string;
  /** 조금 더 진한 유리 (탭바·시트·세그먼트) */
  glassFillStrong: string;
  /** 1px 실루엣 테두리 (차분한 쿨그레이 톤) */
  glassBorder: string;
  /** 테두리 안쪽의 밝은 베벨선 */
  glassBorderSoft: string;
  /** 유리 상단의 빛나는 선 */
  glassHighlight: string;
  /** 유리 표면 광택 (위 → 아래) */
  glassSheen: readonly [string, string];
  /** 유리 아래쪽에 깔리는 그늘 (두께감) */
  glassShade: string;
  /** 유리 그림자 색 (부드러운 확산) */
  glassShadow: string;
  /** 카드 하단에만 얹는 아주 약한 블루 틴트 (위 → 아래) */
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

  /** 위젯 미리보기 배경 (앱 유리보다 불투명한 실제 위젯 느낌) */
  widget: string;
  /** 위젯 안쪽 블록 */
  widgetFill: string;
  /** 위젯 테두리 */
  widgetBorder: string;
}

const light: ThemeColors = {
  background: '#EDF1F7',
  backdrop: ['#F5F7FB', '#EFF3F9', '#E6ECF5'],
  backdropLight: 'rgba(255, 255, 255, 0.85)',

  glassFill: 'rgba(255, 255, 255, 0.85)',
  glassFillStrong: 'rgba(255, 255, 255, 0.93)',
  glassBorder: 'rgba(150, 173, 208, 0.34)',
  glassBorderSoft: 'rgba(255, 255, 255, 0.98)',
  glassHighlight: 'rgba(255, 255, 255, 1)',
  glassSheen: ['rgba(255, 255, 255, 0.55)', 'rgba(255, 255, 255, 0.02)'],
  glassShade: 'rgba(32, 56, 98, 0.05)',
  glassShadow: 'rgba(45, 74, 122, 0.16)',
  glassTint: ['rgba(90, 150, 255, 0)', 'rgba(90, 150, 255, 0.09)'],

  label: '#0E1524',
  secondaryLabel: 'rgba(18, 30, 50, 0.62)',
  tertiaryLabel: 'rgba(18, 30, 50, 0.38)',
  separator: 'rgba(18, 30, 50, 0.11)',
  hairline: 'rgba(18, 30, 50, 0.20)',

  tint: '#2E6FF2',
  tintSoft: 'rgba(90, 150, 255, 0.12)',
  tintGradient: ['#5A96FF', '#2E6FF2'],
  tintShadow: 'rgba(46, 111, 242, 0.30)',
  onTint: '#FFFFFF',
  success: '#0FA968',
  successSoft: 'rgba(15, 169, 104, 0.14)',
  track: 'rgba(18, 30, 50, 0.10)',
  danger: '#F04452',

  widget: 'rgba(255, 255, 255, 0.90)',
  widgetFill: 'rgba(18, 30, 50, 0.045)',
  widgetBorder: 'rgba(150, 173, 208, 0.30)',
};

const dark: ThemeColors = {
  background: '#0E1117',
  backdrop: ['#0E1117', '#111620', '#141A24'],
  backdropLight: 'rgba(120, 160, 220, 0.10)',

  glassFill: 'rgba(26, 32, 44, 0.84)',
  glassFillStrong: 'rgba(33, 41, 55, 0.90)',
  glassBorder: 'rgba(255, 255, 255, 0.11)',
  glassBorderSoft: 'rgba(255, 255, 255, 0.07)',
  glassHighlight: 'rgba(255, 255, 255, 0.18)',
  glassSheen: ['rgba(255, 255, 255, 0.07)', 'rgba(255, 255, 255, 0)'],
  glassShade: 'rgba(0, 0, 0, 0.14)',
  glassShadow: 'rgba(0, 0, 0, 0.55)',
  glassTint: ['rgba(90, 150, 255, 0)', 'rgba(90, 150, 255, 0.10)'],

  label: '#F2F6FC',
  secondaryLabel: 'rgba(224, 233, 247, 0.62)',
  tertiaryLabel: 'rgba(224, 233, 247, 0.36)',
  separator: 'rgba(224, 233, 247, 0.10)',
  hairline: 'rgba(224, 233, 247, 0.18)',

  tint: '#6FA8FF',
  tintSoft: 'rgba(111, 168, 255, 0.16)',
  tintGradient: ['#5F9BFF', '#2F6FF0'],
  tintShadow: 'rgba(0, 0, 0, 0.45)',
  onTint: '#FFFFFF',
  success: '#32D583',
  successSoft: 'rgba(50, 213, 131, 0.16)',
  track: 'rgba(224, 233, 247, 0.12)',
  danger: '#FF6B61',

  widget: 'rgba(23, 29, 40, 0.94)',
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

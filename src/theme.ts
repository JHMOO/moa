import { useColorScheme } from 'react-native';

/**
 * 미니멀 팔레트 — 따뜻한 오프화이트 / 딥 다크.
 *
 * 유리 카드·블러·그라디언트·그림자를 모두 걷어내고,
 *  - 바탕: 라이트 `#FAF9F6` / 다크 `#111111`
 *  - 항목 구분: 1px 헤어라인(`separator`)
 *  - 강조: 루틴 이모지의 포인트 컬러 + 앰버(`tint`, FAB 전용)
 * 만 남긴다. 화면 코드는 항상 `useTheme()`의 colors만 쓴다.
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

  /** 앰버 포인트 (플로팅 + 버튼) */
  tint: string;
  /** 앰버의 연한 배경 */
  tintSoft: string;
  /** 앰버 위 글자 */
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

const light: ThemeColors = {
  background: '#FAF9F6',
  surface: '#FFFFFF',
  fill: '#F1EFE9',

  label: '#111111',
  secondaryLabel: '#7A756C',
  tertiaryLabel: '#ACA69C',

  separator: '#E7E3DA',
  hairline: '#D8D2C7',

  tint: '#E3A008',
  tintSoft: 'rgba(227, 160, 8, 0.14)',
  onTint: '#FFFFFF',
  danger: '#E5484D',
  track: '#EFECE6',

  widget: '#FFFFFF',
  widgetFill: '#F4F2ED',
  widgetBorder: '#E9E5DD',
};

const dark: ThemeColors = {
  background: '#111111',
  surface: '#1B1B1B',
  fill: '#1F1F1F',

  label: '#F4F2EE',
  secondaryLabel: '#9B968D',
  tertiaryLabel: '#66625B',

  separator: '#262626',
  hairline: '#3A3A3A',

  tint: '#F0B429',
  tintSoft: 'rgba(240, 180, 41, 0.16)',
  onTint: '#111111',
  danger: '#FF6B61',
  track: '#262626',

  widget: '#191919',
  widgetFill: '#232323',
  widgetBorder: '#2B2B2B',
};

export const palettes = { light, dark } as const;

export function useTheme(): { colors: ThemeColors; isDark: boolean } {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  return { colors: isDark ? dark : light, isDark };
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
export const TAB_BAR_GAP = 12;

/** 오른쪽 아래 동그란 + 버튼 */
export const FAB_SIZE = 56;

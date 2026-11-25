import { useColorScheme } from 'react-native';

/**
 * iOS 시스템 컬러를 기준으로 만든 라이트/다크 팔레트.
 * 화면 코드에서는 항상 `useTheme()`이 돌려주는 colors만 사용한다.
 */
export interface ThemeColors {
  /** 화면 바탕 (iOS grouped background) */
  background: string;
  /** 카드/리스트 배경 */
  card: string;
  /** 카드 안의 보조 블록 (이모지 원, 칩 등) */
  fill: string;
  /** 기본 글자 */
  label: string;
  /** 보조 글자 */
  secondaryLabel: string;
  /** 3순위 글자 (요일, 힌트) */
  tertiaryLabel: string;
  /** 구분선 */
  separator: string;
  /** 강조색 (버튼, 링크) */
  tint: string;
  /** 강조색의 아주 연한 배경 */
  tintSoft: string;
  /** 완료 상태 색 */
  success: string;
  /** 완료 상태의 연한 배경 */
  successSoft: string;
  /** 진행바 트랙 */
  track: string;
  /** 삭제 등 위험 동작 */
  danger: string;
  /** 탭바 배경 */
  tabBar: string;
}

const light: ThemeColors = {
  background: '#F2F2F7',
  card: '#FFFFFF',
  fill: '#F2F2F7',
  label: '#000000',
  secondaryLabel: 'rgba(60, 60, 67, 0.6)',
  tertiaryLabel: 'rgba(60, 60, 67, 0.3)',
  separator: 'rgba(60, 60, 67, 0.18)',
  tint: '#007AFF',
  tintSoft: 'rgba(0, 122, 255, 0.10)',
  success: '#34C759',
  successSoft: 'rgba(52, 199, 89, 0.14)',
  track: '#E5E5EA',
  danger: '#FF3B30',
  tabBar: 'rgba(249, 249, 249, 0.94)',
};

const dark: ThemeColors = {
  background: '#000000',
  card: '#1C1C1E',
  fill: '#2C2C2E',
  label: '#FFFFFF',
  secondaryLabel: 'rgba(235, 235, 245, 0.6)',
  tertiaryLabel: 'rgba(235, 235, 245, 0.3)',
  separator: 'rgba(84, 84, 88, 0.6)',
  tint: '#0A84FF',
  tintSoft: 'rgba(10, 132, 255, 0.16)',
  success: '#30D158',
  successSoft: 'rgba(48, 209, 88, 0.18)',
  track: '#2C2C2E',
  danger: '#FF453A',
  tabBar: 'rgba(22, 22, 24, 0.94)',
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
  row: 12,
  pill: 999,
} as const;

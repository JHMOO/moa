import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { withAlpha } from '../constants/emojiPalette';
import { useTheme, type ThemeColors } from '../theme';

/** 기본 높이 — 실제 카드는 정사각형(높이 = 폭)으로 덮어쓴다 (2027-01-02 사용자 결정) */
export const CARD_HEIGHT = 120;
/** 카드 모서리 */
export const CARD_RADIUS = 20;

/**
 * 루틴 카드 틀 — 루틴 탭의 RoutineCard 와 달성률 탭의 기록 카드가 같은 모양을 쓴다.
 * 위: 이모지 + 오른쪽 표시(체크 원·›), 아래: 작은 줄 → 이름/값 → 맨 아래 줄.
 */
export const cardFrameStyles = StyleSheet.create({
  card: {
    height: CARD_HEIGHT,
    borderRadius: CARD_RADIUS,
    padding: 12,
    justifyContent: 'space-between',
  },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  emoji: {
    fontSize: 24,
    lineHeight: 28,
  },
  bottom: {
    gap: 2,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.3,
    lineHeight: 18,
  },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bar: {
    flex: 1,
    flexDirection: 'row',
    gap: 2,
  },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  footText: {
    fontSize: 10.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  meta: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});

/** 카드 바탕 — 끝낸(목표 달성) 카드는 루틴 색으로 옅게 물든다 */
export function cardBackground(
  colors: ThemeColors,
  isDark: boolean,
  neu: boolean,
  tintColor: string | null,
): string {
  if (tintColor) return withAlpha(tintColor, isDark ? 0.24 : 0.14);
  return neu ? colors.background : colors.surface;
}

/** 칸 막대의 빈 칸 색 */
export function segmentTrack(colors: ThemeColors, isDark: boolean): string {
  return withAlpha(colors.label, isDark ? 0.14 : 0.08);
}

interface CardFrameProps {
  width: number;
  /** 목표를 채워 루틴 색으로 물들일 때 그 색 */
  tintColor?: string | null;
  topLeft: ReactNode;
  topRight?: ReactNode;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** 루틴 카드와 같은 틀 (누름은 감싸는 쪽이 맡는다) */
export function CardFrame({
  width,
  tintColor = null,
  topLeft,
  topRight,
  children,
  style,
}: CardFrameProps) {
  const { colors, isDark, neu } = useTheme();
  return (
    <View
      style={[
        cardFrameStyles.card,
        { width, height: width, backgroundColor: cardBackground(colors, isDark, !!neu, tintColor) },
        neu && !tintColor ? neu.raised : null,
        style,
      ]}
    >
      <View style={cardFrameStyles.top}>
        {topLeft}
        {topRight}
      </View>
      <View style={cardFrameStyles.bottom}>{children}</View>
    </View>
  );
}

/** 칸 막대 — 칸마다 색 (흐린 칸은 dim) */
export function SegmentBar({
  segments,
}: {
  segments: ReadonlyArray<{ color: string; dim?: boolean }>;
}) {
  return (
    <View style={cardFrameStyles.bar}>
      {segments.map((segment, index) => (
        <View
          key={index}
          style={[
            cardFrameStyles.segment,
            { backgroundColor: segment.color, opacity: segment.dim ? 0.45 : 1 },
          ]}
        />
      ))}
    </View>
  );
}

/** 카드 맨 아래 작은 글자 */
export function CardFootText({ children, color }: { children: ReactNode; color?: string }) {
  const { colors } = useTheme();
  return (
    <Text
      numberOfLines={1}
      style={[cardFrameStyles.footText, { color: color ?? colors.tertiaryLabel }]}
    >
      {children}
    </Text>
  );
}

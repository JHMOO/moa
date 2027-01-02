import { memo } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { readableInk, withAlpha } from '../constants/emojiPalette';
import { useTheme } from '../theme';

/** 루틴 탭 이번 주 띠의 동그라미 지름 */
export const BUBBLE_SIZE = 40;
/** 고른 날·오늘 테두리와 동그라미 사이 */
export const BUBBLE_RING_GAP = 3;
/** 고른 날·오늘 테두리 두께 */
export const BUBBLE_RING_WIDTH = 2;

/** 테두리까지 포함한 바깥 지름 */
export function bubbleRingSize(size: number): number {
  return size + (BUBBLE_RING_GAP + BUBBLE_RING_WIDTH) * 2;
}

/** 물 색 — 다 채우면 꽉 찬 색, 아니면 옅은 색 (루틴 탭 이번 주 띠와 같다) */
export function bubbleWaterColor(color: string, isDark: boolean, full: boolean): string {
  return full ? color : withAlpha(color, isDark ? 0.38 : 0.3);
}

interface WaterBubbleProps {
  /** 0~1 — 아래에서부터 이만큼 물이 찬다 */
  ratio: number;
  /** 동그라미 안 글자 (날짜 숫자·달 숫자) */
  label: string | number;
  /** 동그라미 지름 (기본 40) */
  size?: number;
  /** 물 색 (기본 포인트 색) */
  color?: string;
  /** 바깥 테두리 (오늘·고른 날) */
  ring?: boolean;
  /** 미래·시작 전 — 물 없이 흐린 글자 */
  future?: boolean;
  /** 흐리게 (쉬는 날 등) */
  dim?: boolean;
  fontSize?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * 물 찬 동그라미 — 루틴 탭 이번 주 띠(WeekStrip)의 날짜 원과 같은 모양을
 * 누를 수 없고 움직이지 않는 정적인 그림으로 그린다 (달성률 탭 카드·달력·공유 이미지).
 */
export const WaterBubble = memo(function WaterBubble({
  ratio,
  label,
  size = BUBBLE_SIZE,
  color,
  ring = false,
  future = false,
  dim = false,
  fontSize = 16,
  style,
}: WaterBubbleProps) {
  const { colors, isDark } = useTheme();
  const tint = color ?? colors.tint;
  const clamped = Math.max(0, Math.min(1, ratio));
  const full = clamped >= 1;
  const outer = bubbleRingSize(size);
  const numberColor =
    full && !future ? readableInk(tint) : future ? colors.tertiaryLabel : colors.label;
  return (
    <View
      style={[
        styles.ring,
        {
          width: outer,
          height: outer,
          borderRadius: outer / 2,
          borderColor: ring ? tint : 'transparent',
          opacity: dim ? 0.5 : 1,
        },
        style,
      ]}
    >
      <View
        style={[
          styles.bubble,
          { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.fill },
        ]}
      >
        {future || clamped <= 0 ? null : (
          <View
            style={[
              styles.water,
              {
                height: Math.max(2, Math.round(size * clamped)),
                backgroundColor: bubbleWaterColor(tint, isDark, full),
              },
            ]}
          />
        )}
        <Text allowFontScaling={false} style={[styles.number, { fontSize, color: numberColor }]}>
          {label}
        </Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  ring: {
    borderWidth: BUBBLE_RING_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubble: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  water: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  number: {
    fontWeight: '800',
    letterSpacing: -0.4,
    fontVariant: ['tabular-nums'],
  },
});

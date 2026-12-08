import { memo, useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';

import { withAlpha } from '../constants/emojiPalette';
import { useTheme } from '../theme';
import { WEEKDAY_LABELS } from '../utils/date';

export interface WeekStripDay {
  /** `YYYY-MM-DD` */
  key: string;
  /** 날짜 숫자 (1~31) */
  day: number;
  /** 그날 달성률 0~1 */
  ratio: number;
}

interface WeekStripProps {
  /** 월요일부터 일요일까지 7일 */
  days: WeekStripDay[];
  selectedKey: string;
  todayKey: string;
  onSelect: (key: string) => void;
}

const BUBBLE = 40;
const RING_GAP = 3;
const RING_WIDTH = 2;

/**
 * 이번 주 띠 — 요일마다 동그라미가 그날 달성률만큼 물처럼 차오른다.
 * 다 채운 날은 포인트 색으로 꽉 차고, 고른 날은 포인트 색 테두리, 오늘은 '오늘' 라벨.
 * 미래는 흐리게, 누를 수 없다.
 */
export function WeekStrip({ days, selectedKey, todayKey, onSelect }: WeekStripProps) {
  return (
    <View style={styles.row}>
      {days.map((d, i) => (
        <DayBubble
          key={d.key}
          label={d.key === todayKey ? '오늘' : WEEKDAY_LABELS[i]}
          day={d.day}
          ratio={d.ratio}
          dayKey={d.key}
          isToday={d.key === todayKey}
          isSelected={d.key === selectedKey}
          isFuture={d.key > todayKey}
          onSelect={onSelect}
        />
      ))}
    </View>
  );
}

interface DayBubbleProps {
  label: string;
  day: number;
  ratio: number;
  dayKey: string;
  isToday: boolean;
  isSelected: boolean;
  isFuture: boolean;
  onSelect: (key: string) => void;
}

const DayBubble = memo(function DayBubble({
  label,
  day,
  ratio,
  dayKey,
  isToday,
  isSelected,
  isFuture,
  onSelect,
}: DayBubbleProps) {
  const { colors, isDark } = useTheme();
  const clamped = Math.max(0, Math.min(1, ratio));
  const full = clamped >= 1;
  const level = useRef(new Animated.Value(clamped)).current;
  useEffect(() => {
    Animated.timing(level, {
      toValue: clamped,
      duration: 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [clamped, level]);

  const labelColor = isToday
    ? colors.tint
    : isFuture
      ? colors.tertiaryLabel
      : colors.secondaryLabel;
  const numberColor = full ? '#FFFFFF' : isFuture ? colors.tertiaryLabel : colors.label;

  return (
    <Pressable
      onPress={() => onSelect(dayKey)}
      disabled={isFuture}
      accessibilityRole="button"
      accessibilityLabel={`${label} ${day}일, ${Math.round(clamped * 100)}% 달성`}
      accessibilityState={{ selected: isSelected, disabled: isFuture }}
      hitSlop={4}
      style={({ pressed }) => [styles.cell, { opacity: pressed ? 0.6 : 1 }]}
    >
      <Text
        style={[styles.label, { color: labelColor, fontWeight: isToday ? '700' : '600' }]}
        allowFontScaling={false}
      >
        {label}
      </Text>
      <View style={[styles.ring, { borderColor: isSelected ? colors.tint : 'transparent' }]}>
        <View style={[styles.bubble, { backgroundColor: colors.fill }]}>
          <Animated.View
            style={[
              styles.water,
              {
                backgroundColor: full ? colors.tint : withAlpha(colors.tint, isDark ? 0.38 : 0.3),
                height: level.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, BUBBLE],
                }),
              },
            ]}
          />
          <Text style={[styles.number, { color: numberColor }]} allowFontScaling={false}>
            {day}
          </Text>
        </View>
      </View>
    </Pressable>
  );
});

const RING = BUBBLE + (RING_GAP + RING_WIDTH) * 2;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginHorizontal: -4,
  },
  cell: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  label: {
    fontSize: 12,
    letterSpacing: -0.2,
  },
  ring: {
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    borderWidth: RING_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubble: {
    width: BUBBLE,
    height: BUBBLE,
    borderRadius: BUBBLE / 2,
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
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.4,
    fontVariant: ['tabular-nums'],
  },
});

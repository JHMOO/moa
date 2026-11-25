import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';

import { useTheme } from '../theme';

export interface Segment<T extends string> {
  key: T;
  label: string;
  /** 라벨 옆에 작게 붙는 보조 표시 */
  badge?: string;
  /** 고를 수 없는 항목 (예: 소형 위젯의 '연간') */
  disabled?: boolean;
}

interface SegmentedControlProps<T extends string> {
  segments: ReadonlyArray<Segment<T>>;
  value: T;
  onChange: (key: T) => void;
}

const PADDING = 3;

/**
 * 회색 트랙 위에서 흰 썸이 미끄러지는 세그먼트.
 * 테두리·그림자·그라디언트 없이 면 대비만으로 "지금 고른 것"을 보여 준다.
 */
export function SegmentedControl<T extends string>({
  segments,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  const { colors, isDark } = useTheme();
  const [width, setWidth] = useState(0);
  const translateX = useRef(new Animated.Value(0)).current;

  const index = Math.max(
    0,
    segments.findIndex((segment) => segment.key === value),
  );
  const itemWidth = width > 0 ? (width - PADDING * 2) / segments.length : 0;

  useEffect(() => {
    Animated.spring(translateX, {
      toValue: index * itemWidth,
      useNativeDriver: true,
      speed: 20,
      bounciness: 4,
    }).start();
  }, [index, itemWidth, translateX]);

  const handleLayout = (event: LayoutChangeEvent) => {
    setWidth(event.nativeEvent.layout.width);
  };

  return (
    <View style={[styles.track, { backgroundColor: colors.fill }]}>
      <View style={styles.row} onLayout={handleLayout}>
        {itemWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.thumb,
              {
                width: itemWidth,
                transform: [{ translateX }],
                backgroundColor: colors.surface,
                shadowOpacity: isDark ? 0 : 0.06,
              },
            ]}
          />
        ) : null}

        {segments.map((segment) => {
          const active = segment.key === value;
          const disabled = segment.disabled === true;
          return (
            <Pressable
              key={segment.key}
              onPress={() => onChange(segment.key)}
              disabled={disabled}
              accessibilityRole="tab"
              accessibilityState={{ selected: active, disabled }}
              style={({ pressed }) => [
                styles.item,
                { opacity: pressed ? 0.7 : disabled ? 0.35 : 1 },
              ]}
              hitSlop={4}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.label,
                  {
                    color: active ? colors.label : colors.secondaryLabel,
                    fontWeight: active ? '700' : '600',
                  },
                ]}
              >
                {segment.label}
                {segment.badge ? (
                  <Text style={{ color: colors.tertiaryLabel }}> {segment.badge}</Text>
                ) : null}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    borderRadius: 999,
    padding: PADDING,
  },
  row: {
    flexDirection: 'row',
    height: 36,
  },
  thumb: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    borderRadius: 999,
    shadowColor: '#000000',
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  item: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 13,
    letterSpacing: -0.2,
    lineHeight: 17,
    textAlign: 'center',
  },
});

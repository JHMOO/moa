import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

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
  /** 작은 서브 바 */
  compact?: boolean;
  /** 달성률 화면의 큰 세그먼트 (높이 40) */
  large?: boolean;
}

const PADDING = 3;

interface ItemBox {
  x: number;
  width: number;
}

/**
 * iOS 26 UISegmentedControl 모양 — 캡슐 트랙 위에서 캡슐 썸이 미끄러진다.
 * 트랙은 시스템 fill(회색 반투명), 썸은 밝은 면 + 옅은 그림자, 구분선 없음.
 * 글자색은 모두 label, 고른 칸만 굵게 (시스템과 같다).
 *
 * ★ 썸의 위치·폭은 **각 항목이 실제로 그려진 좌표(onLayout)** 에서 그대로 가져온다.
 *   그래서 라벨이 어디에 있든 그 폭·위치에 정확히 겹쳐 어떤 화면 폭에서도
 *   활성 박스가 라벨 정중앙에 온다.
 */
export function SegmentedControl<T extends string>({
  segments,
  value,
  onChange,
  compact = false,
  large = false,
}: SegmentedControlProps<T>) {
  const { colors, neu } = useTheme();
  const [boxes, setBoxes] = useState<ItemBox[]>([]);
  const translateX = useRef(new Animated.Value(0)).current;

  const index = Math.max(
    0,
    segments.findIndex((segment) => segment.key === value),
  );

  /** 측정 전(첫 프레임)에는 같은 폭으로 나눈 값으로 그려 둔다 — 썸이 깜빡이지 않게 */
  const measured = boxes.length === segments.length && boxes.every((box) => box.width > 0);
  const fallbackWidth = useMemo(() => {
    if (boxes.length > 0 && boxes.every((box) => box.width > 0)) {
      return boxes[0].width;
    }
    return 0;
  }, [boxes]);

  const thumbX = measured ? boxes[index].x : index * fallbackWidth;
  const thumbWidth = measured ? boxes[index].width : fallbackWidth;

  useEffect(() => {
    Animated.spring(translateX, {
      toValue: thumbX,
      useNativeDriver: true,
      speed: 20,
      bounciness: 4,
    }).start();
  }, [thumbX, translateX]);

  const handleItemLayout = (itemIndex: number) => (event: LayoutChangeEvent) => {
    const { x, width } = event.nativeEvent.layout;
    setBoxes((current) => {
      if (current[itemIndex] && current[itemIndex].x === x && current[itemIndex].width === width) {
        return current;
      }
      const next = current.slice();
      next[itemIndex] = { x, width };
      return next;
    });
  };

  return (
    <View style={[styles.track, { backgroundColor: colors.segmentTrack }, neu?.inset]}>
      <View style={[styles.row, compact && styles.rowCompact, large && styles.rowLarge]}>
        {thumbWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.thumb,
              {
                width: thumbWidth,
                transform: [{ translateX }],
                backgroundColor: colors.segmentThumb,
              },
              neu && { ...neu.raisedSmall, shadowOpacity: 0 },
            ]}
          />
        ) : null}

        {segments.map((segment, itemIndex) => {
          const active = segment.key === value;
          const disabled = segment.disabled === true;
          return (
            <Pressable
              key={segment.key}
              onPress={() => onChange(segment.key)}
              onLayout={handleItemLayout(itemIndex)}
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
                  compact && styles.labelCompact,
                  large && styles.labelLarge,
                  {
                    color: colors.label,
                    fontWeight: active ? '600' : '500',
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
    height: 34,
  },
  rowCompact: {
    height: 28,
  },
  rowLarge: {
    height: 34,
  },
  label: {
    fontSize: 13,
    letterSpacing: -0.2,
    lineHeight: 17,
    textAlign: 'center',
  },
  labelCompact: {
    fontSize: 12,
    lineHeight: 15,
  },
  labelLarge: {
    fontSize: 15,
    lineHeight: 19,
  },
  thumb: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    borderRadius: 999,
    shadowColor: '#000000',
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  item: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

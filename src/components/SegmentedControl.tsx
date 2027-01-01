import { useEffect, useMemo, useRef, useState } from 'react';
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
  /** 작은 서브 바 */
  compact?: boolean;
  /** 달성률 화면의 큰 세그먼트 (높이 40) */
  large?: boolean;
}

const PADDING = 2;

interface ItemBox {
  x: number;
  width: number;
}

/**
 * iOS UISegmentedControl 스타일 세그먼트 — 둥근 트랙 위에서 고른 칸(썸)이 미끄러진다.
 * 그라데이션·그림자 없이 면 대비만으로 "지금 고른 것"을 보여 주고,
 * 고르지 않은 칸 사이에는 얇은 세로 구분선을 둔다.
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
      if (
        current[itemIndex] &&
        current[itemIndex].x === x &&
        current[itemIndex].width === width
      ) {
        return current;
      }
      const next = current.slice();
      next[itemIndex] = { x, width };
      return next;
    });
  };

  return (
    <View style={[styles.track, { backgroundColor: colors.segmentTrack }, neu?.inset]}>
      <View
        style={[
          styles.row,
          compact && styles.rowCompact,
          large && styles.rowLarge,
        ]}
      >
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
          const prevActive = itemIndex > 0 && segments[itemIndex - 1].key === value;
          const showSeparator = itemIndex > 0 && !active && !prevActive;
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
              {showSeparator ? (
                <View style={[styles.separator, { backgroundColor: colors.separator }]} />
              ) : null}
              <Text
                numberOfLines={1}
                style={[
                  styles.label,
                  compact && styles.labelCompact,
                  large && styles.labelLarge,
                  {
                    color: active ? colors.label : colors.secondaryLabel,
                    fontWeight: active ? '700' : '500',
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
    borderRadius: 11,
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
    height: 40,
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
    fontSize: 14,
    lineHeight: 18,
  },
  thumb: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    borderRadius: 9,
  },
  item: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  separator: {
    position: 'absolute',
    left: 0,
    top: '22%',
    bottom: '22%',
    width: 1,
  },
});

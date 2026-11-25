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
import { GlassSurface } from './Glass';

interface Segment<T extends string> {
  key: T;
  label: string;
  /** 라벨 옆에 작게 붙는 개수/보조 표시 */
  badge?: string;
}

interface SegmentedControlProps<T extends string> {
  segments: ReadonlyArray<Segment<T>>;
  value: T;
  onChange: (key: T) => void;
}

const PADDING = 3;

/** 유리 알약(pill) 안에서 흰 썸(thumb)이 미끄러지는 iOS 세그먼트 컨트롤 */
export function SegmentedControl<T extends string>({
  segments,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  const { colors } = useTheme();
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
      speed: 18,
      bounciness: 6,
    }).start();
  }, [index, itemWidth, translateX]);

  const handleLayout = (event: LayoutChangeEvent) => {
    setWidth(event.nativeEvent.layout.width);
  };

  return (
    <GlassSurface radius={999} intensity={26} strong flat contentStyle={styles.inner}>
      <View style={styles.row} onLayout={handleLayout}>
        {itemWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.thumb,
              {
                width: itemWidth,
                backgroundColor: colors.glassFillStrong,
                borderColor: colors.glassBorder,
                transform: [{ translateX }],
              },
            ]}
          />
        ) : null}

        {segments.map((segment) => {
          const active = segment.key === value;
          return (
            <Pressable
              key={segment.key}
              onPress={() => onChange(segment.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={styles.item}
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
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  inner: {
    borderRadius: 999,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    height: 34,
    padding: PADDING,
    alignItems: 'center',
  },
  thumb: {
    position: 'absolute',
    top: PADDING,
    left: PADDING,
    bottom: PADDING,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth * 2,
    shadowColor: '#000000',
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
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
  },
});

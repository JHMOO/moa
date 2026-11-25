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
import { TintSurface } from './PrimaryButton';

interface Segment<T extends string> {
  key: T;
  label: string;
  /** 라벨 옆에 작게 붙는 개수/보조 표시 */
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
 * 유리 트랙 안에서 활성 썸이 블루 그라디언트로 미끄러지는 세그먼트 컨트롤.
 * (레퍼런스의 활성 토글처럼 "지금 고른 것"만 파랗게 채운다)
 *
 * 트랙도 반투명 유리라, 뒤로 지나가는 카드가 은은하게 비치며 블러된다.
 */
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
    <GlassSurface radius={999} intensity={48} flat contentStyle={styles.inner}>
      <View style={styles.row} onLayout={handleLayout}>
        {itemWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.thumb,
              {
                width: itemWidth,
                transform: [{ translateX }],
                shadowColor: colors.tintShadow,
              },
            ]}
          >
            <TintSurface radius={999} style={StyleSheet.absoluteFill} />
          </Animated.View>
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
              style={({ pressed }) => [styles.item, { opacity: pressed ? 0.85 : 1 }]}
              hitSlop={4}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.label,
                  {
                    color: active
                      ? colors.onTint
                      : disabled
                        ? colors.tertiaryLabel
                        : colors.secondaryLabel,
                    fontWeight: active ? '800' : '600',
                    opacity: disabled ? 0.6 : 1,
                  },
                ]}
              >
                {segment.label}
                {segment.badge ? (
                  <Text
                    style={{
                      color: active ? 'rgba(255,255,255,0.72)' : colors.tertiaryLabel,
                    }}
                  >
                    {' '}
                    {segment.badge}
                  </Text>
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
    overflow: 'hidden',
    shadowOpacity: 1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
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

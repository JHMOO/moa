import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { useTheme } from '../theme';

interface CheckCircleProps {
  completed: boolean;
  /** 채워지는 원의 색 (기본: 완료 초록, 보통은 루틴 포인트 컬러를 넘긴다) */
  color?: string;
  size?: number;
}

/**
 * 동그란 체크 원 — 비어 있으면 얇은 회색 링, 완료하면 루틴 색으로 채우고 ✓.
 * 누를 때 살짝 튀어오르는 스프링만 담당한다 (터치·햅틱은 감싸는 행이 맡는다).
 */
export function CheckCircle({ completed, color, size = 26 }: CheckCircleProps) {
  const { colors } = useTheme();
  const fill = color ?? colors.label;
  const progress = useRef(new Animated.Value(completed ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(progress, {
      toValue: completed ? 1 : 0,
      useNativeDriver: true,
      speed: 24,
      bounciness: 12,
    }).start();
  }, [completed, progress]);

  const scale = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.55, 1],
  });

  return (
    <View
      style={[
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: completed ? 'transparent' : colors.hairline,
        },
      ]}
    >
      <Animated.View
        style={[
          styles.fill,
          {
            borderRadius: size / 2,
            backgroundColor: fill,
            opacity: progress,
            transform: [{ scale }],
          },
        ]}
      />
      <Animated.Text
        style={[
          styles.check,
          {
            fontSize: size * 0.54,
            lineHeight: Math.round(size * 0.64),
            opacity: progress,
          },
        ]}
      >
        ✓
      </Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  fill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  check: {
    color: '#FFFFFF',
    fontWeight: '700',
    textAlign: 'center',
  },
});

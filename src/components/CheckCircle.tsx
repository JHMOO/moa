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
  /** 체크할 때만 원 전체가 한 번 톡 튀는 크기 (1 → 1.12 → 1) */
  const pop = useRef(new Animated.Value(1)).current;
  const firstRender = useRef(true);

  useEffect(() => {
    Animated.spring(progress, {
      toValue: completed ? 1 : 0,
      useNativeDriver: true,
      speed: 24,
      bounciness: 12,
    }).start();
    // 첫 화면·날짜 넘김으로 그려질 때는 튀지 않는다 — 눌러서 바뀐 순간에만
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (completed) {
      pop.setValue(1);
      Animated.sequence([
        Animated.timing(pop, { toValue: 1.12, duration: 90, useNativeDriver: true }),
        Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 18, bounciness: 8 }),
      ]).start();
    }
  }, [completed, progress, pop]);

  const scale = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.55, 1],
  });

  return (
    <Animated.View
      style={[
        styles.base,
        { transform: [{ scale: pop }] },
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
            transform: [
              {
                scale: progress.interpolate({
                  inputRange: [0, 0.6, 1],
                  outputRange: [0.3, 0.7, 1],
                }),
              },
            ],
          },
        ]}
      >
        ✓
      </Animated.Text>
    </Animated.View>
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

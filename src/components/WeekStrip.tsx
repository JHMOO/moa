import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useTheme } from '../theme';
import { WEEKDAY_LABELS, fromDateKey } from '../utils/date';
import { BUBBLE_RING_WIDTH, BUBBLE_SIZE, bubbleRingSize, bubbleWaterColor } from './WaterBubble';

export interface WeekStripDay {
  /** `YYYY-MM-DD` */
  key: string;
  /** 날짜 숫자 (1~31) */
  day: number;
  /** 그날 달성률 0~1 */
  ratio: number;
}

interface WeekStripProps {
  /** [지난주, 이번 주, 다음 주] — 각각 월요일부터 일요일까지 7일 */
  weeks: [WeekStripDay[], WeekStripDay[], WeekStripDay[]];
  selectedKey: string;
  todayKey: string;
  onSelect: (key: string) => void;
  /** 띠를 밀어 한 주 넘겼을 때 — -1 = 지난주, +1 = 다음 주 */
  onSwipeWeek: (direction: -1 | 1) => void;
  /** 다음 주로 넘어갈 수 있는지 (이번 주면 고무줄 저항만) */
  canGoNext: boolean;
  /** 끌 수 있는 스위치 (순서 편집 중) */
  enabled?: boolean;
}

/** 동그라미 모양은 달성률 탭의 정적 WaterBubble 과 같은 값을 쓴다 */
const BUBBLE = BUBBLE_SIZE;
const RING_WIDTH = BUBBLE_RING_WIDTH;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * 이번 주 띠 — 요일마다 동그라미가 그날 달성률만큼 물처럼 차오른다.
 * 다 채운 날은 포인트 색으로 꽉 차고, 고른 날은 포인트 색 테두리, 오늘은 '오늘' 라벨.
 * 미래는 흐리게, 누를 수 없다.
 *
 * 띠는 [지난주 | 이번 주 | 다음 주] 세 장을 가로로 이어 붙인 페이저다.
 * - 띠를 좌우로 밀면 손가락을 따라오다가 한 주 단위로 넘어간다.
 * - 아래 루틴 화면을 넘기다 주가 바뀌면(월 → 지난주 일) 띠도 미끄러지며 넘어간다.
 */
export function WeekStrip({
  weeks,
  selectedKey,
  todayKey,
  onSelect,
  onSwipeWeek,
  canGoNext,
  enabled = true,
}: WeekStripProps) {
  const [width, setWidth] = useState(0);
  const [rowHeight, setRowHeight] = useState(0);
  /**
   * 주마다 자기 자리(번호 × 폭)에 고정으로 그려 두고, 띠 전체를 그 자리로 옮겨 보여 준다.
   * 넘긴 뒤 띠를 '가운데로 되돌리는' 순간이 없으니, 네이티브 애니메이션과 React 그림이
   * 엇갈려 옛 주가 번쩍일 틈이 없다.
   */
  const translateX = useRef(new Animated.Value(0)).current;
  const widthRef = useRef(0);
  widthRef.current = width;
  const swipeRef = useRef(onSwipeWeek);
  swipeRef.current = onSwipeWeek;
  const canNextRef = useRef(canGoNext);
  canNextRef.current = canGoNext;
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const busyRef = useRef(false);

  const weekKey = weeks[1][0]?.key ?? '';
  /** 기준 주(번호 0) — 처음 본 주 */
  const anchorRef = useRef(weekKey);
  const indexOf = (key: string) =>
    Math.round((fromDateKey(key).getTime() - fromDateKey(anchorRef.current).getTime()) / WEEK_MS);
  const weekIndex = indexOf(weekKey);
  const weekIndexRef = useRef(weekIndex);
  weekIndexRef.current = weekIndex;
  /** 띠가 지금 보여 주는(또는 가는 중인) 주 번호 */
  const shownRef = useRef(weekIndex);
  /** 끌기 시작할 때 띠 위치 */
  const startRef = useRef(0);

  const lastWidthRef = useRef(0);
  useLayoutEffect(() => {
    if (!width) return;
    const shown = shownRef.current;
    const widthChanged = lastWidthRef.current !== width;
    lastWidthRef.current = width;
    shownRef.current = weekIndex;
    if (widthChanged) {
      translateX.setValue(-weekIndex * width);
      return;
    }
    if (shown === weekIndex) return; // 띠를 밀어서 이미 그 주에 와 있다
    if (Math.abs(weekIndex - shown) === 1) {
      // 아래 화면을 넘기다 주가 바뀜 — 옆 주로 미끄러져 간다 (옛 주 칸은 그대로 남아 있다)
      Animated.timing(translateX, {
        toValue: -weekIndex * width,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
      return;
    }
    translateX.setValue(-weekIndex * width);
  }, [weekIndex, width, translateX]);

  const panResponder = useMemo(() => {
    const goTo = (index: number) =>
      Animated.spring(translateX, {
        toValue: -index * widthRef.current,
        useNativeDriver: true,
        speed: 22,
        bounciness: 0,
      }).start();
    const shouldCapture = (dx: number, dy: number) =>
      enabledRef.current &&
      !busyRef.current &&
      Math.abs(dx) > 8 &&
      Math.abs(dx) > Math.abs(dy) * 1.2;
    /** 손을 뗐을 때 — 한 주 넘길지, 제자리로 돌아갈지 */
    const finish = (dx: number, vx: number) => {
      const w = widthRef.current;
      const shown = shownRef.current;
      // 조금(56pt) 넘게 밀었거나, 민 방향으로 튕겼으면 넘긴다 (천천히 밀어도 넘어가게)
      const flicked = Math.abs(vx) > 0.3 && Math.sign(vx) === Math.sign(dx);
      const farEnough = Math.abs(dx) > Math.min(56, w * 0.15) || flicked;
      const toNext = dx < 0;
      if (!w || !farEnough || (toNext && !canNextRef.current)) {
        goTo(shown);
        return;
      }
      const direction: -1 | 1 = toNext ? 1 : -1;
      const target = shown + direction;
      busyRef.current = true;
      shownRef.current = target;
      const remaining = Math.abs(-target * w - (startRef.current + dx));
      const speed = Math.max(Math.abs(vx), 1.1);
      Animated.timing(translateX, {
        toValue: -target * w,
        duration: Math.max(140, Math.min(280, remaining / speed)),
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(() => {
        busyRef.current = false;
        swipeRef.current(direction);
        // 안전장치: 주가 실제로 안 바뀌었으면 원래 주로 돌아간다
        setTimeout(() => {
          if (shownRef.current === target && weekIndexRef.current !== target) {
            shownRef.current = weekIndexRef.current;
            goTo(weekIndexRef.current);
          }
        }, 900);
      });
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponderCapture: (_e, g) => shouldCapture(g.dx, g.dy),
      onMoveShouldSetPanResponder: (_e, g) => shouldCapture(g.dx, g.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        startRef.current = -shownRef.current * widthRef.current;
        translateX.stopAnimation();
      },
      onPanResponderMove: (_e, g) => {
        const w = widthRef.current;
        let dx = g.dx;
        if (dx < 0 && !canNextRef.current) dx = -Math.min(Math.abs(dx) * 0.24, 36);
        translateX.setValue(startRef.current + Math.max(-w, Math.min(w, dx)));
      },
      onPanResponderRelease: (_e, g) => finish(g.dx, g.vx),
      // 다른 곳에 제스처를 빼앗겨도 손을 뗀 것처럼 판단한다
      onPanResponderTerminate: (_e, g) => finish(g.dx, g.vx),
    });
  }, [translateX]);

  return (
    <View
      style={[styles.viewport, { height: rowHeight }]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      {...panResponder.panHandlers}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX }] }]}>
        {weeks.map((days) => {
          const key = days[0]?.key ?? '';
          const index = indexOf(key);
          const current = key === weekKey;
          return (
            <View
              key={key}
              style={[styles.row, { position: 'absolute', top: 0, left: index * width, width }]}
              pointerEvents={current ? 'auto' : 'none'}
              onLayout={
                current ? (e) => setRowHeight(Math.ceil(e.nativeEvent.layout.height)) : undefined
              }
            >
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
        })}
      </Animated.View>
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

  /** 오늘만, 다 채우기 전까지는 물이 담긴 것처럼 물결이 출렁인다 */
  const wavy = isToday && !full && clamped > 0;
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
          {wavy ? (
            <TodayWater level={level} color={colors.tint} isDark={isDark} />
          ) : (
            <Animated.View
              style={[
                styles.water,
                {
                  backgroundColor: bubbleWaterColor(colors.tint, isDark, full),
                  height: level.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, BUBBLE],
                  }),
                },
              ]}
            />
          )}
          <Text style={[styles.number, { color: numberColor }]} allowFontScaling={false}>
            {day}
          </Text>
        </View>
      </View>
    </Pressable>
  );
});

/**
 * 오늘 원 안의 물 — 부드러운 사인 물결이 옆으로 흘러가며 찰랑인다.
 * 두 겹(뒤는 옅고 조금 높게, 반 파장 어긋나게, 다른 속도로)이 겹쳐 수면이 일렁인다.
 * (SVG 없이 1pt 막대로 사인 곡선을 그린다 — react-native-svg는 체크 시 앱이 죽었다)
 * 물결 두 파장 폭의 그림을 한 파장만큼 옮기고 처음으로 → 이음매 없이 무한 반복(네이티브).
 */
const WAVES = [
  // 뒤 겹
  { length: 50, amp: 2.4, lift: 1.4, duration: 3400, offset: 0.5, alpha: [0.2, 0.24] },
  // 앞 겹
  { length: 44, amp: 2.0, lift: 0, duration: 2600, offset: 0, alpha: [0.3, 0.36] },
] as const;

/** 폭 2λ를 1pt 막대로 나눈 사인 수면 높이 (막대 위쪽 위치, 수면 가운데 = amp) */
function waveBars(length: number, amp: number, offset: number) {
  const bars: number[] = [];
  for (let x = 0; x < length * 2; x++) {
    bars.push(amp - amp * Math.sin(2 * Math.PI * ((x + 0.5) / length + offset)));
  }
  return bars;
}

function TodayWater({
  level,
  color,
  isDark,
}: {
  level: Animated.Value;
  color: string;
  isDark: boolean;
}) {
  const flows = useRef(WAVES.map(() => new Animated.Value(0))).current;
  useEffect(() => {
    const loops: Animated.CompositeAnimation[] = [];
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (cancelled || reduce) return;
        WAVES.forEach((w, i) => {
          flows[i].setValue(0);
          const loop = Animated.loop(
            Animated.timing(flows[i], {
              toValue: 1,
              duration: w.duration,
              easing: Easing.linear,
              useNativeDriver: true,
            }),
          );
          loops.push(loop);
          loop.start();
        });
      });
    return () => {
      cancelled = true;
      loops.forEach((loop) => loop.stop());
    };
  }, [flows]);

  const bars = useMemo(() => WAVES.map((w) => waveBars(w.length, w.amp, w.offset)), []);

  // 물 높이(0~1) → 물 윗면 위치 (위에서부터)
  const top = level.interpolate({ inputRange: [0, 1], outputRange: [BUBBLE, 0] });
  return (
    <>
      {WAVES.map((w, i) => {
        const height = BUBBLE + w.amp * 2 + 4;
        const translateX = flows[i].interpolate({
          inputRange: [0, 1],
          outputRange: [-w.length, 0],
        });
        return (
          // 물 높이(JS 구동)와 옆 흐름(네이티브 구동)을 다른 뷰에 둔다.
          // 한 뷰에 섞으면 level 이 네이티브로 넘어가서, 체크로 물 높이를 바꿀 때 앱이 죽는다.
          <Animated.View
            key={i}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              top: Animated.add(top, -w.amp - w.lift),
              width: w.length * 2,
              height,
            }}
          >
            <Animated.View
              needsOffscreenAlphaCompositing
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                right: 0,
                bottom: 0,
                opacity: isDark ? w.alpha[1] : w.alpha[0],
                transform: [{ translateX }],
              }}
            >
              {bars[i].map((y, x) => (
                <View
                  key={x}
                  style={{
                    position: 'absolute',
                    left: x,
                    width: 1.25,
                    top: y,
                    bottom: 0,
                    backgroundColor: color,
                  }}
                />
              ))}
            </Animated.View>
          </Animated.View>
        );
      })}
    </>
  );
}

const RING = bubbleRingSize(BUBBLE);

const styles = StyleSheet.create({
  viewport: {
    overflow: 'hidden',
    marginHorizontal: -4,
  },
  track: {
    flexDirection: 'row',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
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

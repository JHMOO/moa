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

import { withAlpha } from '../constants/emojiPalette';
import { useTheme } from '../theme';
import { WEEKDAY_LABELS, fromDateKey } from '../utils/date';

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

const BUBBLE = 40;
const RING_GAP = 3;
const RING_WIDTH = 2;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
/** React가 바꾼 그림이 네이티브 화면에 실제로 붙을 때까지 넉넉히 기다리는 시간 */
const SETTLE_MS = 60;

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
  const translateX = useRef(new Animated.Value(0)).current;
  const widthRef = useRef(0);
  widthRef.current = width;
  const swipeRef = useRef(onSwipeWeek);
  swipeRef.current = onSwipeWeek;
  const canNextRef = useRef(canGoNext);
  canNextRef.current = canGoNext;
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  /** 띠를 밀어서 넘긴 경우 — 새 주가 그려지면 그냥 가운데로 되돌린다 */
  const swipedRef = useRef(false);
  const busyRef = useRef(false);

  const weekKey = weeks[1][0]?.key ?? '';
  /**
   * 띠를 밀어 넘긴 직후에는 세 장을 모두 새 주로 그려 둔다.
   * 띠를 가운데로 되돌리는 일(네이티브 애니메이션)과 새 주가 그려지는 일(React)이
   * 같은 프레임에 맞춰지지 않아, 옛 주의 숫자·채움이 한 프레임 번쩍였기 때문이다.
   * 어느 쪽이 먼저 와도 새 주만 보이게 한 뒤, 되돌리고 나서 양옆을 원래대로 돌린다.
   */
  const [settledKey, setSettledKey] = useState(weekKey);
  const [lockedKey, setLockedKey] = useState<string | null>(null);
  const locked = lockedKey === weekKey && settledKey !== weekKey;
  /** 아래 화면을 넘기다 주가 바뀐 직후 — 잠깐 옛 주를 세 장 모두에 그려 둔다 */
  const [hold, setHold] = useState<WeekStripDay[] | null>(null);
  const pages = hold ? [hold, hold, hold] : locked ? [weeks[1], weeks[1], weeks[1]] : weeks;
  const prevWeeksRef = useRef(weeks);

  /** 옆 주의 시작 날짜 — 넘긴 뒤 잠글 주를 미리 알아 둔다 */
  const nextWeekKeyRef = useRef<string[]>([]);
  nextWeekKeyRef.current = weeks.map((days) => days[0]?.key ?? '');
  const lastWeekKeyRef = useRef(weekKey);
  useLayoutEffect(() => {
    const last = lastWeekKeyRef.current;
    lastWeekKeyRef.current = weekKey;
    if (last === weekKey) return;
    const w = widthRef.current;
    if (swipedRef.current) {
      swipedRef.current = false;
      // 세 장이 모두 새 주로 '화면에 붙은 뒤'에 되돌린다. 다음 프레임(rAF)만 기다리면
      // 네이티브 쪽에서 새 그림이 붙기 전에 띠가 먼저 돌아가 옛 주가 번쩍였다.
      let timer: ReturnType<typeof setTimeout> | undefined;
      const first = setTimeout(() => {
        translateX.setValue(0);
        busyRef.current = false;
        timer = setTimeout(() => setSettledKey(weekKey), 120);
      }, SETTLE_MS);
      return () => {
        clearTimeout(first);
        if (timer) clearTimeout(timer);
        translateX.setValue(0);
        busyRef.current = false;
      };
    }
    setSettledKey(weekKey);
    if (!w || !last) {
      translateX.setValue(0);
      return;
    }
    // 아래 화면을 넘기다 주가 바뀜 — 옛 주가 있던 자리에서 미끄러져 들어온다.
    const gap = Math.round(
      (fromDateKey(weekKey).getTime() - fromDateKey(last).getTime()) / WEEK_MS,
    );
    if (Math.abs(gap) !== 1) {
      translateX.setValue(0);
      return;
    }
    // 옛 주를 잠깐 세 장 모두에 그려 두고(어느 프레임에도 새 주가 먼저 비치지 않게),
    // 띠를 옛 주 자리로 옮긴 뒤 풀어서 새 주로 미끄러져 들어오게 한다.
    setHold(prevWeeksRef.current[1]);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const first = setTimeout(() => {
      translateX.setValue(gap > 0 ? w : -w);
      timer = setTimeout(() => {
        setHold(null);
        Animated.timing(translateX, {
          toValue: 0,
          duration: 280,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
      }, SETTLE_MS);
    }, SETTLE_MS);
    return () => {
      clearTimeout(first);
      if (timer) clearTimeout(timer);
      setHold(null);
      translateX.setValue(0);
    };
  }, [weekKey, translateX]);
  useEffect(() => {
    prevWeeksRef.current = weeks;
  });

  const panResponder = useMemo(() => {
    const springBack = () =>
      Animated.spring(translateX, {
        toValue: 0,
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
      // 조금(56pt) 넘게 밀었거나, 민 방향으로 튕겼으면 넘긴다 (천천히 밀어도 넘어가게)
      const flicked = Math.abs(vx) > 0.3 && Math.sign(vx) === Math.sign(dx);
      const farEnough = Math.abs(dx) > Math.min(56, w * 0.15) || flicked;
      const toNext = dx < 0;
      if (!w || !farEnough || (toNext && !canNextRef.current)) {
        springBack();
        return;
      }
      const direction: -1 | 1 = toNext ? 1 : -1;
      busyRef.current = true;
      const remaining = w - Math.abs(dx);
      const speed = Math.max(Math.abs(vx), 1.1);
      Animated.timing(translateX, {
        toValue: -direction * w,
        duration: Math.max(140, Math.min(280, remaining / speed)),
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished) {
          busyRef.current = false;
          springBack();
          return;
        }
        swipedRef.current = true;
        setLockedKey(nextWeekKeyRef.current[direction === 1 ? 2 : 0]);
        swipeRef.current(direction);
        // 안전장치: 주가 바뀌지 않으면 제자리로
        setTimeout(() => {
          if (busyRef.current) {
            busyRef.current = false;
            swipedRef.current = false;
            springBack();
          }
        }, 900);
      });
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponderCapture: (_e, g) => shouldCapture(g.dx, g.dy),
      onMoveShouldSetPanResponder: (_e, g) => shouldCapture(g.dx, g.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => translateX.stopAnimation(),
      onPanResponderMove: (_e, g) => {
        const w = widthRef.current;
        let dx = g.dx;
        if (dx < 0 && !canNextRef.current) dx = -Math.min(Math.abs(dx) * 0.24, 36);
        translateX.setValue(Math.max(-w, Math.min(w, dx)));
      },
      onPanResponderRelease: (_e, g) => finish(g.dx, g.vx),
      // 다른 곳에 제스처를 빼앗겨도 손을 뗀 것처럼 판단한다 (천천히 민 경우 되돌아가던 문제)
      onPanResponderTerminate: (_e, g) => finish(g.dx, g.vx),
    });
  }, [translateX]);

  return (
    <View
      style={styles.viewport}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      {...panResponder.panHandlers}
    >
      <Animated.View
        style={[styles.track, { width: width * 3, left: -width, transform: [{ translateX }] }]}
      >
        {pages.map((days, page) => (
          <View
            key={page}
            style={[styles.row, { width }]}
            pointerEvents={page === 1 ? 'auto' : 'none'}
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
        ))}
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
                  backgroundColor: full ? colors.tint : withAlpha(colors.tint, isDark ? 0.38 : 0.3),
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
 * 오늘 원 안의 물 — 낮은 물결 줄을 옆으로 천천히 흘려 잔잔하게 일렁이게 한다.
 * 두 겹(뒤는 옅게, 반대로 흐르게)이 겹쳐 수면이 얇게 요동치는 느낌이 난다.
 */
const WAVE_LENGTH = 12;
const WAVES = [
  { amp: 1.1, duration: 2600, reverse: true, offset: WAVE_LENGTH / 2, alpha: [0.14, 0.18] },
  { amp: 1.3, duration: 1900, reverse: false, offset: 0, alpha: [0.26, 0.32] },
] as const;
const RIPPLES = Math.ceil(BUBBLE / WAVE_LENGTH) + 2;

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
        WAVES.forEach((wave, i) => {
          flows[i].setValue(0);
          const loop = Animated.loop(
            Animated.timing(flows[i], {
              toValue: 1,
              duration: wave.duration,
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

  // 물 높이(0~1) → 물 윗면 위치 (위에서부터)
  const top = level.interpolate({ inputRange: [0, 1], outputRange: [BUBBLE, 0] });
  return (
    <>
      {WAVES.map((wave, i) => {
        // 물결 머리 = 큰 원의 윗부분 — 폭 WAVE_LENGTH, 높이 amp인 낮은 호가 되도록 반지름을 정한다
        const radius = ((WAVE_LENGTH / 2) ** 2 + wave.amp ** 2) / (2 * wave.amp);
        // 물결 한 칸만큼 흐르고 처음으로 — 모양이 같아서 이음매가 안 보인다
        const translateX = flows[i].interpolate({
          inputRange: [0, 1],
          outputRange: wave.reverse ? [-WAVE_LENGTH, 0] : [0, -WAVE_LENGTH],
        });
        return (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={[styles.waveAnchor, { top: Animated.add(top, -wave.amp) }]}
          >
            <Animated.View
              // 겹치는 원들이 진해지지 않게 한 덩어리로 투명도를 준다
              needsOffscreenAlphaCompositing
              style={[
                styles.waveRow,
                {
                  left: -wave.offset,
                  opacity: isDark ? wave.alpha[1] : wave.alpha[0],
                  transform: [{ translateX }],
                },
              ]}
            >
              {/* 수면 아래 물 */}
              <View style={[styles.waveBody, { top: wave.amp, backgroundColor: color }]} />
              {/* 낮은 물결 머리들 */}
              {Array.from({ length: RIPPLES }, (_, k) => (
                <View
                  key={k}
                  style={{
                    position: 'absolute',
                    left: k * WAVE_LENGTH + WAVE_LENGTH / 2 - radius,
                    top: 0,
                    width: radius * 2,
                    height: radius * 2,
                    borderRadius: radius,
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

const RING = BUBBLE + (RING_GAP + RING_WIDTH) * 2;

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
  waveAnchor: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: BUBBLE + 4,
  },
  waveRow: {
    position: 'absolute',
    top: 0,
    width: RIPPLES * WAVE_LENGTH,
    height: BUBBLE + 4,
  },
  waveBody: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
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

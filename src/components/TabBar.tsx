import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import {
  FAB_GAP,
  FAB_SIZE,
  SCREEN_PADDING,
  TAB_BAR_HEIGHT,
  tabBarBottom,
  useTheme,
} from '../theme';
import { GlassContainer, GlassView } from 'expo-glass-effect';

import { GLASS_AVAILABLE } from './GlassSurface';

const AnimatedGlass = Animated.createAnimatedComponent(GlassView);

export type TabKey = 'today' | 'stats' | 'widget' | 'settings';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface TabBarProps {
  active: TabKey;
  /** 홈 인디케이터 영역만큼 아래를 띄운다 */
  bottomInset: number;
  onChange: (tab: TabKey) => void;
  /** + 버튼(루틴 추가)을 보일지 — 루틴 탭에서만 */
  showAdd: boolean;
  onAdd: () => void;
}

const ITEMS: ReadonlyArray<{
  key: TabKey;
  label: string;
  icon: IoniconName;
  activeIcon: IoniconName;
}> = [
  { key: 'today', label: '루틴', icon: 'checkbox-outline', activeIcon: 'checkbox' },
  { key: 'stats', label: '달성률', icon: 'stats-chart-outline', activeIcon: 'stats-chart' },
  { key: 'widget', label: '위젯', icon: 'grid-outline', activeIcon: 'grid' },
  { key: 'settings', label: '설정', icon: 'settings-outline', activeIcon: 'settings' },
];

/** 캡슐 안쪽 좌우 여백 */
const INNER_PAD = 4;
/** + 버튼이 차지하는 가로 폭 (버튼 + 간격) */
const ADD_SPACE = FAB_SIZE + FAB_GAP;

/**
 * 화면 아래에 떠 있는 Liquid Glass 탭바 + 오른쪽 + 버튼 (iOS 26 탭바 패턴).
 *
 * - 탭바 높이·모양은 모든 탭에서 같다. 루틴 탭에서만 오른쪽에 + 버튼이 '뿅' 나타나고,
 *   다른 탭으로 가면 + 버튼이 줄어들며 사라지고 캡슐이 그 자리까지 늘어난다.
 * - 고른 탭 아래에는 유리 렌즈(옅은 알약)가 깔린다. 탭바 위를 손가락으로 끌면
 *   렌즈가 손가락을 따라가고, 손을 뗀 칸으로 탭이 바뀐다 (스와이프 앤 스톱).
 * - 애니메이션 값은 모두 JS 드라이버 한 종류만 쓴다 (폭·위치를 함께 움직이므로).
 */
export function TabBar({ active, bottomInset, onChange, showAdd, onAdd }: TabBarProps) {
  const { colors, isDark, neu } = useTheme();
  const { width: screenWidth } = useWindowDimensions();

  const activeIndex = Math.max(
    0,
    ITEMS.findIndex((item) => item.key === active),
  );

  /** 0 = + 버튼 없음(캡슐 전체 폭) · 1 = + 버튼 있음 */
  const addProgress = useRef(new Animated.Value(showAdd ? 1 : 0)).current;
  /** 같은 움직임의 네이티브 사본 — + 버튼(위치·크기·투명도)은 JS 스레드가 바빠도 부드럽게 */
  const addNative = useRef(new Animated.Value(showAdd ? 1 : 0)).current;
  /** 렌즈 위치 (칸 번호, 끄는 동안에는 소수) */
  const lensPos = useRef(new Animated.Value(activeIndex)).current;
  /** 끄는 동안 렌즈를 살짝 키운다 */
  const lensLift = useRef(new Animated.Value(0)).current;
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  useEffect(() => {
    const config = {
      toValue: showAdd ? 1 : 0,
      speed: 12,
      bounciness: showAdd ? 4 : 0,
    };
    Animated.parallel([
      Animated.spring(addProgress, { ...config, useNativeDriver: false }),
      Animated.spring(addNative, { ...config, useNativeDriver: true }),
    ]).start();
  }, [showAdd, addProgress, addNative]);

  useEffect(() => {
    Animated.spring(lensPos, {
      toValue: activeIndex,
      useNativeDriver: false,
      speed: 18,
      bounciness: 6,
    }).start();
  }, [activeIndex, lensPos]);

  const fullWidth = screenWidth - SCREEN_PADDING * 2;
  /** + 버튼이 있을 때 줄어드는 폭 — 튀는 값(1 초과)은 캡슐에 전하지 않는다 */
  const clamped = addProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const barRight = clamped.interpolate({
    inputRange: [0, 1],
    outputRange: [SCREEN_PADDING, SCREEN_PADDING + ADD_SPACE],
  });
  const baseItemWidth = (fullWidth - INNER_PAD * 2) / ITEMS.length;
  const itemWidth = clamped.interpolate({
    inputRange: [0, 1],
    outputRange: [baseItemWidth, baseItemWidth - ADD_SPACE / ITEMS.length],
  });
  const lensX = Animated.add(INNER_PAD, Animated.multiply(lensPos, itemWidth));
  const lensScale = lensLift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });

  // + 버튼은 탭바 '아래 층'에 있다. 루틴 탭으로 오면 탭바가 줄어들며 그 밑에서 미끄러져 나오고,
  // 다른 탭으로 가면 늘어나는 탭바 밑으로 숨어든다.
  const addShift = addNative.interpolate({
    inputRange: [0, 1],
    outputRange: [-ADD_SPACE, 0],
    extrapolate: 'clamp',
  });
  const addScale = addNative.interpolate({
    inputRange: [0, 1, 2],
    outputRange: [0.92, 1, 1.08],
  });
  // 완전히 숨었을 때는 그림자·가장자리도 안 보이게
  const addOpacity = addNative.interpolate({
    inputRange: [0, 0.05],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const glass = GLASS_AVAILABLE && !neu;
  const fallbackBar = {
    backgroundColor: isDark ? '#1C1C1E' : '#FFFFFF',
    borderColor: colors.separator,
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000000',
    shadowOpacity: isDark ? 0.4 : 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
  };
  const Container = glass ? GlassContainer : View;

  /** 끄는 동안 쓰는 최신 값 (PanResponder 는 한 번만 만든다) */
  const live = useRef({ showAdd, onChange, activeIndex });
  live.current = { showAdd, onChange, activeIndex };

  const pan = useMemo(() => {
    const itemWidthNow = () =>
      (fullWidth - (live.current.showAdd ? ADD_SPACE : 0) - INNER_PAD * 2) / ITEMS.length;
    const posAt = (pageX: number) => {
      const x = pageX - SCREEN_PADDING - INNER_PAD;
      const pos = x / itemWidthNow() - 0.5;
      return Math.min(ITEMS.length - 1, Math.max(0, pos));
    };
    return PanResponder.create({
      // 탭(누름)은 각 버튼이 받고, 가로로 끌기 시작하면 탭바가 가져간다
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
      onMoveShouldSetPanResponderCapture: (_, g) =>
        Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event) => {
        lensPos.stopAnimation();
        Animated.spring(lensLift, { toValue: 1, useNativeDriver: false, speed: 30 }).start();
        const pos = posAt(event.nativeEvent.pageX);
        lensPos.setValue(pos);
        setDragIndex(Math.round(pos));
      },
      onPanResponderMove: (event) => {
        const pos = posAt(event.nativeEvent.pageX);
        lensPos.setValue(pos);
        const rounded = Math.round(pos);
        setDragIndex((current) => (current === rounded ? current : rounded));
      },
      onPanResponderRelease: (event) => {
        const target = Math.round(posAt(event.nativeEvent.pageX));
        Animated.spring(lensLift, { toValue: 0, useNativeDriver: false, speed: 30 }).start();
        Animated.spring(lensPos, {
          toValue: target,
          useNativeDriver: false,
          speed: 18,
          bounciness: 6,
        }).start();
        setDragIndex(null);
        live.current.onChange(ITEMS[target].key);
      },
      onPanResponderTerminate: () => {
        Animated.spring(lensLift, { toValue: 0, useNativeDriver: false, speed: 30 }).start();
        Animated.spring(lensPos, {
          toValue: live.current.activeIndex,
          useNativeDriver: false,
          speed: 18,
        }).start();
        setDragIndex(null);
      },
    });
  }, [fullWidth, lensPos, lensLift]);

  const highlighted = dragIndex ?? activeIndex;

  const barStyle = [
    styles.bar,
    { right: Animated.subtract(barRight, SCREEN_PADDING) },
    !glass && fallbackBar,
    !glass && { overflow: 'visible' as const },
    !glass && neu && { ...neu.raised, borderWidth: 0 },
  ];
  const addStyle = [
    styles.add,
    {
      backgroundColor: glass ? undefined : colors.tint,
      overflow: glass ? ('hidden' as const) : ('visible' as const),
      ...(glass
        ? null
        : {
            shadowColor: '#000000',
            shadowOpacity: 0.25,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 4 },
          }),
      opacity: addOpacity,
      transform: [{ translateX: addShift }, { scale: addScale }],
    },
  ];

  const lens = (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.lens,
        { width: itemWidth, transform: [{ translateX: lensX }, { scale: lensScale }] },
      ]}
    >
      {glass ? (
        <GlassView
          glassEffectStyle="clear"
          colorScheme={isDark ? 'dark' : 'light'}
          tintColor={isDark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.05)'}
          style={[styles.lensFill, styles.lensRim]}
        />
      ) : (
        <View
          style={[
            styles.lensFill,
            { backgroundColor: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.07)' },
          ]}
        />
      )}
    </Animated.View>
  );

  const items = ITEMS.map((item, index) => {
    const on = index === highlighted;
    const color = on ? colors.tint : colors.label;
    return (
      <Pressable
        key={item.key}
        onPress={() => onChange(item.key)}
        accessibilityRole="tab"
        accessibilityLabel={item.label}
        accessibilityState={{ selected: index === activeIndex }}
        style={styles.item}
      >
        <Ionicons name={on ? item.activeIcon : item.icon} size={23} color={color} />
        <Text
          allowFontScaling={false}
          style={[styles.label, { color, fontWeight: on ? '600' : '500' }]}
        >
          {item.label}
        </Text>
      </Pressable>
    );
  });

  const plus = <Ionicons name="add" size={32} color={colors.onTint} />;

  return (
    <View pointerEvents="box-none" style={[styles.dock, { bottom: tabBarBottom(bottomInset) }]}>
      <Container spacing={18} style={styles.container} pointerEvents="box-none">
        {glass ? (
          <AnimatedGlass
            glassEffectStyle="regular"
            isInteractive
            tintColor={colors.tint}
            colorScheme={isDark ? 'dark' : 'light'}
            pointerEvents={showAdd ? 'auto' : 'none'}
            style={addStyle}
          >
            <Pressable
              onPress={onAdd}
              accessibilityRole="button"
              accessibilityLabel="루틴 추가"
              style={styles.addPress}
            >
              {plus}
            </Pressable>
          </AnimatedGlass>
        ) : (
          <Animated.View pointerEvents={showAdd ? 'auto' : 'none'} style={addStyle}>
            <Pressable
              onPress={onAdd}
              accessibilityRole="button"
              accessibilityLabel="루틴 추가"
              style={styles.addPress}
            >
              {plus}
            </Pressable>
          </Animated.View>
        )}
        {glass ? (
          <AnimatedGlass
            {...pan.panHandlers}
            glassEffectStyle="regular"
            colorScheme={isDark ? 'dark' : 'light'}
            style={barStyle}
          >
            {lens}
            {items}
          </AnimatedGlass>
        ) : (
          <Animated.View {...pan.panHandlers} style={barStyle}>
            {lens}
            {items}
          </Animated.View>
        )}
      </Container>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    position: 'absolute',
    left: SCREEN_PADDING,
    right: SCREEN_PADDING,
    height: TAB_BAR_HEIGHT,
  },
  container: {
    flex: 1,
  },
  bar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'stretch',
    borderRadius: TAB_BAR_HEIGHT / 2,
    paddingHorizontal: INNER_PAD,
    overflow: 'hidden',
  },
  lens: {
    position: 'absolute',
    left: 0,
    top: INNER_PAD,
    bottom: INNER_PAD,
  },
  lensFill: {
    flex: 1,
    borderRadius: (TAB_BAR_HEIGHT - INNER_PAD * 2) / 2,
    overflow: 'hidden',
  },
  lensRim: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    paddingTop: 2,
  },
  label: {
    fontSize: 10.5,
    letterSpacing: -0.1,
    lineHeight: 13,
    textAlign: 'center',
  },
  add: {
    position: 'absolute',
    right: 0,
    top: (TAB_BAR_HEIGHT - FAB_SIZE) / 2,
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: FAB_SIZE / 2,
    overflow: 'hidden',
  },
  addPress: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

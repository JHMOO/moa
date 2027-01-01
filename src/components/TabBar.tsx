import Ionicons from '@expo/vector-icons/Ionicons';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { ComponentProps } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  FAB_GAP,
  FAB_SIZE,
  SCREEN_PADDING,
  TAB_BAR_HEIGHT,
  fabBottom,
  tabBarBottom,
  useTheme,
} from '../theme';

export type TabKey = 'today' | 'stats' | 'widget' | 'settings';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface TabBarProps {
  active: TabKey;
  /** 홈 인디케이터 영역만큼 아래를 띄운다 */
  bottomInset: number;
  onChange: (tab: TabKey) => void;
  /** 루틴 탭처럼 오른쪽에 + 버튼이 나란히 있을 때 캡슐 폭을 그만큼 비워 둔다 */
  hasFab?: boolean;
}

const ITEMS: ReadonlyArray<{
  key: TabKey;
  label: string;
  icon: IoniconName;
  activeIcon: IoniconName;
}> = [
  { key: 'today', label: '루틴', icon: 'checkbox-outline', activeIcon: 'checkbox' },
  { key: 'stats', label: '달성률', icon: 'trophy-outline', activeIcon: 'trophy' },
  { key: 'widget', label: '위젯', icon: 'grid-outline', activeIcon: 'grid' },
  { key: 'settings', label: '설정', icon: 'settings-outline', activeIcon: 'settings' },
];

/** iOS 26 이상 — 진짜 Liquid Glass (UIGlassEffect) 를 쓸 수 있는지 */
const GLASS_AVAILABLE = Platform.OS === 'ios' && isLiquidGlassAvailable();

/**
 * 화면 아래에 떠 있는 단일 Liquid Glass 캡슐 탭바 — 루틴 | 달성률 | 위젯 | 설정.
 *
 * - iOS 26 이상에서는 `expo-glass-effect`의 GlassView 로 진짜 Liquid Glass 캡슐을 그리고,
 *   그 아래 버전·안드로이드에서는 같은 자리의 반투명 캡슐로 대신한다.
 * - 아이콘(단색) + 라벨. 고른 항목만 시스템 블루로 물들고 안쪽에 옅은 강조 알약이 깔린다.
 * - + 버튼은 캡슐 오른쪽에 겹치지 않게 따로 나란히 선다 (`hasFab`).
 * 이미 그 탭을 눌러도 onChange 를 그대로 부른다 — App 이 '루틴' 탭에서는
 * 몇 번을 눌러도 오늘 날짜로 돌아가도록 처리한다.
 */
export function TabBar({ active, bottomInset, onChange, hasFab = false }: TabBarProps) {
  const { colors, isDark, neu } = useTheme();

  const items = ITEMS.map((item) => {
    const isActive = item.key === active;
    return (
      <Pressable
        key={item.key}
        onPress={() => onChange(item.key)}
        accessibilityRole="tab"
        accessibilityLabel={item.label}
        accessibilityState={{ selected: isActive }}
        style={({ pressed }) => [styles.item, { opacity: pressed ? 0.6 : 1 }]}
      >
        {isActive ? (
          <View
            pointerEvents="none"
            style={[
              styles.activePill,
              { backgroundColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.06)' },
            ]}
          />
        ) : null}
        <Ionicons
          name={isActive ? item.activeIcon : item.icon}
          size={22}
          color={isActive ? colors.tint : colors.secondaryLabel}
        />
        <Text
          allowFontScaling={false}
          style={[
            styles.label,
            {
              color: isActive ? colors.tint : colors.secondaryLabel,
              fontWeight: isActive ? '700' : '600',
            },
          ]}
        >
          {item.label}
        </Text>
      </Pressable>
    );
  });

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrap,
        {
          bottom: tabBarBottom(bottomInset),
          right: SCREEN_PADDING + (hasFab ? FAB_SIZE + FAB_GAP : 0),
        },
      ]}
    >
      {GLASS_AVAILABLE && !neu ? (
        <GlassView
          glassEffectStyle="regular"
          colorScheme={isDark ? 'dark' : 'light'}
          style={styles.pill}
        >
          {items}
        </GlassView>
      ) : (
        <View
          style={[
            styles.pill,
            {
              backgroundColor: isDark ? 'rgba(28,28,30,0.9)' : 'rgba(255,255,255,0.94)',
              borderColor: colors.separator,
              borderWidth: StyleSheet.hairlineWidth,
              shadowOpacity: isDark ? 0 : 0.08,
            },
            neu && { ...neu.raised, borderWidth: 0, shadowOpacity: 0, elevation: 0 },
          ]}
        >
          {items}
        </View>
      )}
    </View>
  );
}

interface AddFabProps {
  bottomInset: number;
  onPress: () => void;
}

/** 오른쪽 아래 동그란 + 버튼 — 탭바 캡슐 오른쪽에 나란히 선다 (루틴 추가) */
export function AddFab({ bottomInset, onPress }: AddFabProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="루틴 추가"
      style={({ pressed }) => [
        styles.fab,
        {
          bottom: fabBottom(bottomInset),
          backgroundColor: colors.tint,
          transform: [{ scale: pressed ? 0.94 : 1 }],
        },
      ]}
    >
      <View style={[styles.plusBar, { backgroundColor: colors.onTint }]} />
      <View style={[styles.plusBarVertical, { backgroundColor: colors.onTint }]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: SCREEN_PADDING,
    height: TAB_BAR_HEIGHT,
  },
  pill: {
    flex: 1,
    flexDirection: 'row',
    borderRadius: 999,
    overflow: 'hidden',
    paddingHorizontal: 4,
    shadowColor: '#000000',
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingTop: 3,
  },
  activePill: {
    position: 'absolute',
    left: 4,
    right: 4,
    top: 5,
    bottom: 5,
    borderRadius: 22,
  },
  label: {
    fontSize: 10.5,
    letterSpacing: -0.1,
    lineHeight: 13,
    textAlign: 'center',
  },
  fab: {
    position: 'absolute',
    right: SCREEN_PADDING,
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: FAB_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.22,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  /** + 기호의 가로획 — 정확히 가운데에 놓는다 */
  plusBar: {
    position: 'absolute',
    width: 20,
    height: 2,
    borderRadius: 1,
    top: (FAB_SIZE - 2) / 2,
    left: (FAB_SIZE - 20) / 2,
  },
  /** + 기호의 세로획 — 회전 없이 좌표로만 가운데 맞춤 (1px도 틀어지지 않게) */
  plusBarVertical: {
    position: 'absolute',
    width: 2,
    height: 20,
    borderRadius: 1,
    top: (FAB_SIZE - 20) / 2,
    left: (FAB_SIZE - 2) / 2,
  },
});

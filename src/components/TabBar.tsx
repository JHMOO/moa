import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ThemeColors } from '../theme';

export type TabKey = 'today' | 'week';

interface TabBarProps {
  active: TabKey;
  colors: ThemeColors;
  /** 홈 인디케이터 영역만큼 아래를 띄운다 */
  bottomInset: number;
  onChange: (tab: TabKey) => void;
}

/** 탭 아이콘을 View로 그려 아이콘 폰트 의존성을 없앴다. */
function TabIcon({
  tab,
  active,
  colors,
}: {
  tab: TabKey;
  active: boolean;
  colors: ThemeColors;
}) {
  const color = active ? colors.tint : colors.tertiaryLabel;

  if (tab === 'today') {
    return (
      <View style={[styles.todayRing, { borderColor: color }]}>
        {active ? (
          <View style={[styles.todayDot, { backgroundColor: color }]} />
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.weekGrid}>
      {[0, 1, 2, 3, 4, 5].map((index) => (
        <View
          key={index}
          style={[styles.weekDot, { backgroundColor: color }]}
        />
      ))}
    </View>
  );
}

export function TabBar({ active, colors, bottomInset, onChange }: TabBarProps) {
  const items: Array<{ key: TabKey; label: string }> = [
    { key: 'today', label: '오늘' },
    { key: 'week', label: '이번 주' },
  ];

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.separator,
          paddingBottom: Math.max(bottomInset, 10),
        },
      ]}
    >
      {items.map((item) => {
        const isActive = item.key === active;
        return (
          <Pressable
            key={item.key}
            onPress={() => onChange(item.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            style={styles.item}
          >
            <TabIcon tab={item.key} active={isActive} colors={colors} />
            <Text
              style={[
                styles.label,
                { color: isActive ? colors.tint : colors.secondaryLabel },
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 4,
    minHeight: 48,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
  },
  todayRing: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  weekGrid: {
    width: 24,
    height: 24,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignContent: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  weekDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});

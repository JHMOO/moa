import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  FAB_SIZE,
  SCREEN_PADDING,
  TAB_BAR_HEIGHT,
  fabBottom,
  tabBarBottom,
  useTheme,
} from '../theme';

export type TabKey = 'today' | 'stats' | 'widget' | 'settings';

interface TabBarProps {
  active: TabKey;
  /** 홈 인디케이터 영역만큼 아래를 띄운다 */
  bottomInset: number;
  onChange: (tab: TabKey) => void;
}

const ITEMS: ReadonlyArray<{ key: TabKey; label: string }> = [
  { key: 'today', label: '루틴' },
  { key: 'stats', label: '달성률' },
  { key: 'widget', label: '위젯' },
  { key: 'settings', label: '설정' },
];

/**
 * 화면 아래에 떠 있는 알약 탭바 — 루틴 | 달성률 | 위젯 | 설정.
 * 흰(다크: 짙은 회색) 알약 하나에 텍스트만 — 고른 항목만 검게 채운다.
 * + 버튼은 이 탭바에 붙이지 않고 바로 위(오른쪽 아래)에 따로 띄운다.
 * 이미 그 탭을 눌러도 onChange 를 그대로 부른다 — App 이 '루틴' 탭에서는
 * 몇 번을 눌러도 오늘 날짜로 돌아가도록 처리한다.
 */
export function TabBar({ active, bottomInset, onChange }: TabBarProps) {
  const { colors, isDark, neu } = useTheme();

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { bottom: tabBarBottom(bottomInset) }]}
    >
      <View
        style={[
          styles.pill,
          {
            backgroundColor: colors.surface,
            borderColor: colors.separator,
            shadowOpacity: isDark ? 0 : 0.06,
          },
          neu && { ...neu.raised, borderWidth: 0, shadowOpacity: 0, elevation: 0 },
        ]}
      >
        {ITEMS.map((item) => {
          const isActive = item.key === active;
          return (
            <Pressable
              key={item.key}
              onPress={() => onChange(item.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              style={({ pressed }) => [
                styles.item,
                {
                  backgroundColor: isActive && !neu ? colors.label : 'transparent',
                  opacity: pressed ? 0.7 : 1,
                },
                neu && isActive ? neu.inset : null,
              ]}
            >
              <Text
                style={[
                  styles.label,
                  {
                    color: isActive
                      ? neu
                        ? colors.tint
                        : colors.background
                      : colors.secondaryLabel,
                  },
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

interface AddFabProps {
  bottomInset: number;
  onPress: () => void;
}

/** 오른쪽 아래 동그란 + 버튼 — 탭바 바로 위에 떠 있는다 (루틴 추가) */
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
          shadowColor: colors.tint,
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
    right: SCREEN_PADDING,
    height: TAB_BAR_HEIGHT,
  },
  pill: {
    flex: 1,
    flexDirection: 'row',
    padding: 4,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth * 2,
    shadowColor: '#000000',
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.2,
    lineHeight: 17,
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
    shadowOpacity: 0.28,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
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

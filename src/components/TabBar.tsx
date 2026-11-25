import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../theme';
import { GlassSurface } from './Glass';
import { TintSurface } from './PrimaryButton';

export type TabKey = 'today' | 'stats' | 'widget';

interface TabBarProps {
  active: TabKey;
  /** 홈 인디케이터 영역만큼 아래를 띄운다 */
  bottomInset: number;
  onChange: (tab: TabKey) => void;
}

/** 탭 아이콘을 View로 그려 아이콘 폰트 의존성을 없앴다. */
function TabIcon({ tab, active, color }: { tab: TabKey; active: boolean; color: string }) {
  if (tab === 'today') {
    return (
      <View style={[styles.todayRing, { borderColor: color }]}>
        {active ? <View style={[styles.todayDot, { backgroundColor: color }]} /> : null}
      </View>
    );
  }

  if (tab === 'stats') {
    return (
      <View style={styles.bars}>
        <View style={[styles.bar, { height: 8, backgroundColor: color }]} />
        <View style={[styles.bar, { height: 15, backgroundColor: color }]} />
        <View style={[styles.bar, { height: 11, backgroundColor: color }]} />
      </View>
    );
  }

  return (
    <View style={[styles.widgetBox, { borderColor: color }]}>
      {[0, 1, 2, 3].map((index) => (
        <View
          key={index}
          style={[
            styles.widgetDot,
            { backgroundColor: active ? color : 'transparent', borderColor: color },
          ]}
        />
      ))}
    </View>
  );
}

/**
 * 화면 위에 떠 있는 유리 알약 탭바.
 *
 * 스크롤되는 카드가 이 알약 **뒤로 지나가며 블러**되어 Apple 의 플로팅 글래스 필처럼 보인다.
 * (BlurView 50 + 반투명 채움 0.62 + 상단·좌측 specular rim)
 */
export function TabBar({ active, bottomInset, onChange }: TabBarProps) {
  const { colors } = useTheme();
  const items: Array<{ key: TabKey; label: string }> = [
    { key: 'today', label: '오늘' },
    { key: 'stats', label: '달성률' },
    { key: 'widget', label: '위젯' },
  ];

  return (
    <View
      style={[styles.wrap, { bottom: Math.max(bottomInset, 8) + 6, left: 14, right: 14 }]}
    >
      <GlassSurface radius={999} intensity={50} strong contentStyle={styles.pill}>
        <View style={styles.row}>
          {items.map((item) => {
            const isActive = item.key === active;
            const iconColor = isActive ? colors.onTint : colors.secondaryLabel;
            const label = (
              <View style={styles.itemInner}>
                <TabIcon tab={item.key} active={isActive} color={iconColor} />
                <Text
                  style={[
                    styles.label,
                    { color: isActive ? colors.onTint : colors.secondaryLabel },
                  ]}
                >
                  {item.label}
                </Text>
              </View>
            );

            return (
              <Pressable
                key={item.key}
                onPress={() => onChange(item.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
                style={({ pressed }) => [styles.item, { opacity: pressed ? 0.85 : 1 }]}
                hitSlop={4}
              >
                {isActive ? (
                  <TintSurface radius={999} style={styles.activePill}>
                    {label}
                  </TintSurface>
                ) : (
                  label
                )}
              </Pressable>
            );
          })}
        </View>
      </GlassSurface>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
  },
  pill: {
    borderRadius: 999,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    padding: 5,
    gap: 4,
  },
  item: {
    flex: 1,
  },
  activePill: {
    borderRadius: 999,
  },
  itemInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 6,
    borderRadius: 999,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  todayRing: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  bars: {
    width: 20,
    height: 20,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 2.5,
    paddingBottom: 2,
  },
  bar: {
    width: 3.5,
    borderRadius: 1.5,
  },
  widgetBox: {
    width: 19,
    height: 19,
    borderRadius: 6,
    borderWidth: 1.8,
    padding: 2.6,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignContent: 'space-between',
  },
  widgetDot: {
    width: 5,
    height: 5,
    borderRadius: 1.6,
    borderWidth: 1,
  },
});

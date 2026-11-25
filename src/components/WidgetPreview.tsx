import { Pressable, StyleSheet, Text, View } from 'react-native';

import { withAlpha } from '../constants/emojiPalette';
import { RADIUS, useTheme } from '../theme';
import type { WidgetRoutineItem, WidgetTodayPayload, WidgetWeekPayload } from '../storage/widgetSnapshot';
import { CheckCircle } from './CheckCircle';

/**
 * 실제 iOS 홈 화면 위젯과 같은 비율·질감으로 그린 미리보기.
 * 위젯은 앱 유리보다 불투명하고, 모서리가 더 크게 둥글다.
 */

interface TodayWidgetPreviewProps {
  payload: WidgetTodayPayload;
  dateLabel: string;
  onToggle: (routineId: string) => void;
}

export function TodayWidgetPreview({ payload, dateLabel, onToggle }: TodayWidgetPreviewProps) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.widget,
        {
          backgroundColor: colors.widget,
          borderColor: colors.widgetBorder,
          shadowColor: colors.glassShadow,
        },
      ]}
    >
      <View style={styles.header}>
        <View>
          <Text style={[styles.widgetTitle, { color: colors.label }]}>오늘의 루틴</Text>
          <Text style={[styles.widgetSubtitle, { color: colors.secondaryLabel }]}>{dateLabel}</Text>
        </View>
        <View style={[styles.badge, { backgroundColor: colors.widgetFill }]}>
          <Text style={[styles.badgeText, { color: colors.label }]}>
            {payload.completedToday}/{payload.totalCount}
          </Text>
        </View>
      </View>

      {payload.items.length === 0 ? (
        <Text style={[styles.emptyText, { color: colors.secondaryLabel }]}>
          표시할 루틴이 없어요.{'\n'}아래에서 위젯에 넣을 루틴을 골라 주세요.
        </Text>
      ) : (
        <View style={styles.items}>
          {payload.items.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => onToggle(item.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: item.isCompletedToday }}
              accessibilityLabel={`${item.title} 체크`}
              style={({ pressed }) => [
                styles.itemRow,
                {
                  backgroundColor: pressed
                    ? withAlpha(item.color, 0.14)
                    : colors.widgetFill,
                  borderColor: withAlpha(item.color, 0.24),
                },
              ]}
            >
              <View
                style={[
                  styles.itemEmoji,
                  { backgroundColor: withAlpha(item.color, 0.18) },
                ]}
              >
                <Text style={styles.itemEmojiText}>{item.emoji}</Text>
              </View>
              <Text
                numberOfLines={1}
                style={[
                  styles.itemTitle,
                  {
                    color: item.isCompletedToday ? colors.secondaryLabel : colors.label,
                    textDecorationLine: item.isCompletedToday ? 'line-through' : 'none',
                  },
                ]}
              >
                {item.title}
              </Text>
              <CheckCircle completed={item.isCompletedToday} color={item.color} size={21} />
            </Pressable>
          ))}
        </View>
      )}

      {payload.hiddenCount > 0 ? (
        <Text style={[styles.footer, { color: colors.secondaryLabel }]}>
          +{payload.hiddenCount}개 더 있어요
        </Text>
      ) : null}
    </View>
  );
}

interface WeekWidgetPreviewProps {
  payload: WidgetWeekPayload;
}

export function WeekWidgetPreview({ payload }: WeekWidgetPreviewProps) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.widget,
        {
          backgroundColor: colors.widget,
          borderColor: colors.widgetBorder,
          shadowColor: colors.glassShadow,
        },
      ]}
    >
      <View style={styles.header}>
        <View>
          <Text style={[styles.widgetTitle, { color: colors.label }]}>이번 주 달성</Text>
          <Text style={[styles.widgetSubtitle, { color: colors.secondaryLabel }]}>월~일</Text>
        </View>
        <View style={[styles.badge, { backgroundColor: colors.widgetFill }]}>
          <Text style={[styles.badgeText, { color: colors.label }]}>
            {payload.completedTotal}/{payload.goalTotal}회
          </Text>
        </View>
      </View>

      {payload.items.length === 0 ? (
        <Text style={[styles.emptyText, { color: colors.secondaryLabel }]}>
          표시할 루틴이 없어요.
        </Text>
      ) : (
        <View style={styles.items}>
          {payload.items.map((item) => (
            <WeekRow key={item.id} item={item} />
          ))}
        </View>
      )}

      {payload.hiddenCount > 0 ? (
        <Text style={[styles.footer, { color: colors.secondaryLabel }]}>
          +{payload.hiddenCount}개 더 있어요
        </Text>
      ) : null}
    </View>
  );
}

function WeekRow({ item }: { item: WidgetRoutineItem }) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.itemRow,
        { backgroundColor: colors.widgetFill, borderColor: withAlpha(item.color, 0.24) },
      ]}
    >
      <View style={[styles.itemEmoji, { backgroundColor: withAlpha(item.color, 0.18) }]}>
        <Text style={styles.itemEmojiText}>{item.emoji}</Text>
      </View>
      <Text numberOfLines={1} style={[styles.itemTitle, { color: colors.label }]}>
        {item.title}
      </Text>
      <View style={styles.dots}>
        {item.completedDays.map((done, index) => (
          <View
            key={`${item.id}-${index}`}
            style={[
              styles.dot,
              {
                backgroundColor: done ? item.color : 'transparent',
                borderColor: done ? item.color : colors.hairline,
              },
            ]}
          />
        ))}
      </View>
      <Text
        style={[
          styles.count,
          { color: item.isGoalReached ? item.color : colors.label },
        ]}
      >
        {item.completedCount}
        <Text style={{ color: colors.secondaryLabel }}>/{item.weeklyGoal}회</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  widget: {
    borderRadius: RADIUS.widget,
    borderWidth: 1,
    padding: 11,
    gap: 8,
    shadowOpacity: 0.6,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  widgetTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  widgetSubtitle: {
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 1,
  },
  badge: {
    paddingHorizontal: 8,
    height: 22,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 11.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  items: {
    gap: 4,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 34,
    paddingHorizontal: 7,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  itemEmoji: {
    width: 22,
    height: 22,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemEmojiText: {
    fontSize: 12,
  },
  itemTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  dots: {
    flexDirection: 'row',
    gap: 2,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 2,
    borderWidth: 1,
  },
  count: {
    fontSize: 11.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    minWidth: 44,
    textAlign: 'right',
  },
  emptyText: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 17,
    paddingHorizontal: 2,
    paddingVertical: 6,
  },
  footer: {
    fontSize: 10.5,
    fontWeight: '600',
    paddingHorizontal: 3,
  },
});

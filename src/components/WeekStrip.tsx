import { StyleSheet, Text, View } from 'react-native';

import { RADIUS, type ThemeColors } from '../theme';
import type { WeekDay } from '../utils/week';

interface WeekStripProps {
  days: WeekDay[];
  /** 각 요일에 루틴을 하나라도 했는지 */
  dayActivity: boolean[];
  colors: ThemeColors;
}

/** 월~일 요일과 날짜를 한 줄로 보여주는 머리 카드 */
export function WeekStrip({ days, dayActivity, colors }: WeekStripProps) {
  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      {days.map((day, index) => {
        const active = dayActivity[index] === true;
        return (
          <View key={day.dateKey} style={styles.cell}>
            <Text
              style={[
                styles.weekday,
                {
                  color: day.isToday ? colors.tint : colors.tertiaryLabel,
                },
              ]}
            >
              {day.weekdayLabel}
            </Text>
            <View
              style={[
                styles.dateCircle,
                day.isToday ? { backgroundColor: colors.tint } : null,
              ]}
            >
              <Text
                style={[
                  styles.dateText,
                  {
                    color: day.isToday
                      ? '#FFFFFF'
                      : day.isFuture
                        ? colors.tertiaryLabel
                        : colors.label,
                  },
                ]}
              >
                {day.dayOfMonth}
              </Text>
            </View>
            <View
              style={[
                styles.activityDot,
                {
                  backgroundColor: active
                    ? colors.success
                    : 'transparent',
                },
              ]}
            />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    borderRadius: RADIUS.card,
    paddingVertical: 14,
    paddingHorizontal: 8,
  },
  cell: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
  },
  weekday: {
    fontSize: 11,
    fontWeight: '600',
  },
  dateCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateText: {
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  activityDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
});

import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Routine } from '../models/types';
import { RADIUS, type ThemeColors } from '../theme';
import type { RoutineWeekProgress, WeekDay } from '../utils/week';

interface WeekRoutineCardProps {
  routine: Routine;
  progress: RoutineWeekProgress;
  days: WeekDay[];
  colors: ThemeColors;
  onEdit: () => void;
}

/**
 * 이번 주 화면의 루틴 한 장.
 * `3 / 7회` 처럼 이번 주 달성 횟수와 목표를 함께 보여주고,
 * 월~일 요일별 완료를 도트로 표시한다.
 */
export function WeekRoutineCard({
  routine,
  progress,
  days,
  colors,
  onEdit,
}: WeekRoutineCardProps) {
  return (
    <Pressable
      onPress={onEdit}
      accessibilityRole="button"
      accessibilityLabel={`${routine.title}, 이번 주 ${progress.completedCount} / ${progress.goal}회`}
      accessibilityHint="두 번 탭하면 루틴을 수정합니다."
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.card,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <View style={styles.header}>
        <View style={[styles.emojiBubble, { backgroundColor: colors.fill }]}>
          <Text style={styles.emoji}>{routine.emoji}</Text>
        </View>
        <Text numberOfLines={1} style={[styles.title, { color: colors.label }]}>
          {routine.title}
        </Text>
        <Text
          style={[
            styles.count,
            {
              color: progress.isGoalReached ? colors.success : colors.secondaryLabel,
            },
          ]}
        >
          {progress.completedCount} / {progress.goal}회
        </Text>
      </View>

      <View style={styles.dotsRow}>
        {days.map((day, index) => {
          const done = progress.completedDays[index] === true;
          const borderColor = done
            ? colors.success
            : day.isToday
              ? colors.tint
              : colors.track;
          return (
            <View key={day.dateKey} style={styles.dotCell}>
              <Text
                style={[
                  styles.dotLabel,
                  { color: day.isToday ? colors.tint : colors.tertiaryLabel },
                ]}
              >
                {day.weekdayLabel}
              </Text>
              <View
                style={[
                  styles.dot,
                  {
                    backgroundColor: done ? colors.success : 'transparent',
                    borderColor,
                    opacity: !done && day.isFuture ? 0.5 : 1,
                  },
                ]}
              >
                {done ? <Text style={styles.dotCheck}>✓</Text> : null}
              </View>
            </View>
          );
        })}
      </View>

      <Text style={[styles.footer, { color: colors.secondaryLabel }]}>
        {progress.isGoalReached
          ? '이번 주 목표 달성 🎉'
          : `목표까지 ${progress.remaining}회 남았어요`}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.card,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  emojiBubble: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 18,
  },
  title: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  count: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dotCell: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
  },
  dotLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
  dot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotCheck: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  footer: {
    fontSize: 12,
    fontWeight: '500',
  },
});

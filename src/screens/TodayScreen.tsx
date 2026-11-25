import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { CompletionLog, Routine } from '../models/types';
import { RADIUS, type ThemeColors } from '../theme';
import { formatKoreanDate, fromDateKey, greeting } from '../utils/date';
import {
  getCurrentStreak,
  getDayProgress,
  getRoutineWeekProgress,
  getWeekDays,
  getWeekSummary,
  isCompleted,
} from '../utils/week';
import { RoutineRow } from '../components/RoutineRow';
import { TodaySummaryCard } from '../components/TodaySummaryCard';

interface TodayScreenProps {
  routines: Routine[];
  completions: CompletionLog;
  /** 오늘의 `YYYY-MM-DD` */
  todayDateKey: string;
  colors: ThemeColors;
  onToggle: (routineId: string) => void;
  onAdd: () => void;
  onEdit: (routine: Routine) => void;
}

export function TodayScreen({
  routines,
  completions,
  todayDateKey,
  colors,
  onToggle,
  onAdd,
  onEdit,
}: TodayScreenProps) {
  const today = useMemo(() => fromDateKey(todayDateKey), [todayDateKey]);
  const days = useMemo(() => getWeekDays(today), [today]);
  const dayProgress = useMemo(
    () => getDayProgress(routines, completions, todayDateKey),
    [routines, completions, todayDateKey],
  );
  const weekSummary = useMemo(
    () => getWeekSummary(routines, completions, days),
    [routines, completions, days],
  );

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={[styles.greeting, { color: colors.secondaryLabel }]}>
          {greeting()}
        </Text>
        <Text style={[styles.title, { color: colors.label }]}>오늘의 루틴</Text>
        <Text style={[styles.date, { color: colors.secondaryLabel }]}>
          {formatKoreanDate(today)}
        </Text>
      </View>

      <TodaySummaryCard
        dayProgress={dayProgress}
        weekSummary={weekSummary}
        colors={colors}
      />

      <Text style={[styles.sectionTitle, { color: colors.secondaryLabel }]}>
        루틴 {routines.length}개
      </Text>

      {routines.length === 0 ? (
        <View style={[styles.emptyCard, { backgroundColor: colors.card }]}>
          <Text style={[styles.emptyTitle, { color: colors.label }]}>
            아직 루틴이 없어요
          </Text>
          <Text style={[styles.emptyBody, { color: colors.secondaryLabel }]}>
            매일 지키고 싶은 일을 하나 추가해 보세요.{'\n'}
            주간 목표만큼 채우면 이번 주 화면에서 달성으로 표시돼요.
          </Text>
        </View>
      ) : (
        <View style={[styles.list, { backgroundColor: colors.card }]}>
          {routines.map((routine, index) => {
            const progress = getRoutineWeekProgress(routine, completions, days);
            return (
              <RoutineRow
                key={routine.id}
                routine={routine}
                completed={isCompleted(completions, todayDateKey, routine.id)}
                weekCount={progress.completedCount}
                weekGoal={progress.goal}
                streak={getCurrentStreak(completions, routine.id, today)}
                colors={colors}
                isFirst={index === 0}
                onToggle={() => onToggle(routine.id)}
                onEdit={() => onEdit(routine)}
              />
            );
          })}
        </View>
      )}

      <Pressable
        onPress={onAdd}
        accessibilityRole="button"
        accessibilityLabel="루틴 추가"
        style={({ pressed }) => [
          styles.addButton,
          {
            backgroundColor: pressed ? colors.tintSoft : colors.card,
            borderColor: colors.separator,
          },
        ]}
      >
        <Text style={[styles.addIcon, { color: colors.tint }]}>＋</Text>
        <Text style={[styles.addLabel, { color: colors.tint }]}>루틴 추가</Text>
      </Pressable>

      <Text style={[styles.hint, { color: colors.tertiaryLabel }]}>
        루틴을 길게 누르면 이름·이모지·주간 목표를 수정하거나 삭제할 수 있어요.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 28,
    gap: 14,
  },
  header: {
    gap: 2,
    marginBottom: 2,
  },
  greeting: {
    fontSize: 13,
    fontWeight: '600',
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: -0.8,
  },
  date: {
    fontSize: 15,
    fontWeight: '500',
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 4,
    marginTop: 6,
  },
  list: {
    borderRadius: RADIUS.card,
    overflow: 'hidden',
  },
  emptyCard: {
    borderRadius: RADIUS.card,
    padding: 20,
    gap: 6,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  emptyBody: {
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 19,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 52,
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  addIcon: {
    fontSize: 20,
    fontWeight: '600',
  },
  addLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  hint: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 17,
    marginTop: 2,
  },
});

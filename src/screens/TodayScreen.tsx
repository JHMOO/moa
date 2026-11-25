import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { routinePointColor } from '../constants/emojiPalette';
import type { CompletionLog, Routine } from '../models/types';
import { SCREEN_PADDING, useTheme } from '../theme';
import { formatKoreanDate, fromDateKey, greeting } from '../utils/date';
import {
  getCurrentStreak,
  getDayProgress,
  getRoutineWeekProgress,
  getWeekDays,
  getWeekSummary,
  isCompleted,
} from '../utils/week';
import { GlassSurface } from '../components/Glass';
import { PrimaryButton } from '../components/PrimaryButton';
import { RoutineRow } from '../components/RoutineRow';
import { TodaySummaryCard } from '../components/TodaySummaryCard';

interface TodayScreenProps {
  routines: Routine[];
  completions: CompletionLog;
  /** 오늘의 `YYYY-MM-DD` */
  todayDateKey: string;
  /** 플로팅 탭바에 가리지 않도록 주는 아래 여백 */
  bottomPadding: number;
  onToggle: (routineId: string) => void;
  onAdd: () => void;
  onEdit: (routine: Routine) => void;
}

export function TodayScreen({
  routines,
  completions,
  todayDateKey,
  bottomPadding,
  onToggle,
  onAdd,
  onEdit,
}: TodayScreenProps) {
  const { colors } = useTheme();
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
      contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={[styles.greeting, { color: colors.secondaryLabel }]}>
          {greeting()} · {formatKoreanDate(today)}
        </Text>
        <Text style={[styles.title, { color: colors.label }]}>오늘의 루틴</Text>
      </View>

      <TodaySummaryCard dayProgress={dayProgress} weekSummary={weekSummary} />

      <View style={styles.sectionRow}>
        <Text style={[styles.sectionTitle, { color: colors.secondaryLabel }]}>
          루틴 {routines.length}개
        </Text>
        <PrimaryButton
          label="＋ 추가"
          onPress={onAdd}
          accessibilityLabel="루틴 추가"
          height={28}
          radius={999}
          labelStyle={styles.addChipText}
          style={styles.addChip}
        />
      </View>

      {routines.length === 0 ? (
        <GlassSurface contentStyle={styles.emptyCard}>
          <Text style={[styles.emptyTitle, { color: colors.label }]}>
            아직 루틴이 없어요
          </Text>
          <Text style={[styles.emptyBody, { color: colors.secondaryLabel }]}>
            매일 지키고 싶은 일을 하나 추가해 보세요.{'\n'}
            주간 목표만큼 채우면 달성률 화면에 색으로 쌓여요.
          </Text>
          <PrimaryButton
            label="＋ 첫 루틴 추가하기"
            onPress={onAdd}
            height={42}
            radius={13}
            labelStyle={styles.emptyButtonText}
            style={styles.emptyButton}
          />
        </GlassSurface>
      ) : (
        <GlassSurface contentStyle={styles.list}>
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
                color={routinePointColor(routine)}
                isFirst={index === 0}
                onToggle={() => onToggle(routine.id)}
                onEdit={() => onEdit(routine)}
              />
            );
          })}
        </GlassSurface>
      )}

      <Text style={[styles.hint, { color: colors.tertiaryLabel }]}>
        행을 길게 누르면 이름·이모지·주간 목표를 수정할 수 있어요.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 2,
    gap: 9,
  },
  header: {
    gap: 1,
    paddingHorizontal: 2,
    paddingTop: 2,
  },
  greeting: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  title: {
    fontSize: 27,
    fontWeight: '800',
    letterSpacing: -1,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 4,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  addChip: {
    minWidth: 62,
  },
  addChipText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  list: {
    paddingVertical: 2,
  },
  emptyCard: {
    padding: 16,
    gap: 6,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptyBody: {
    fontSize: 12.5,
    fontWeight: '500',
    lineHeight: 18,
  },
  emptyButton: {
    marginTop: 6,
  },
  emptyButtonText: {
    fontSize: 14,
  },
  hint: {
    fontSize: 11.5,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 1,
  },
});

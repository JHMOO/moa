import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ProgressBar } from '../components/ProgressBar';
import { WeekRoutineCard } from '../components/WeekRoutineCard';
import { WeekStrip } from '../components/WeekStrip';
import type { CompletionLog, Routine } from '../models/types';
import { RADIUS, type ThemeColors } from '../theme';
import { formatWeekRange, fromDateKey } from '../utils/date';
import {
  getRoutineWeekProgress,
  getWeekDays,
  getWeekSummary,
  isCompleted,
} from '../utils/week';

interface WeekScreenProps {
  routines: Routine[];
  completions: CompletionLog;
  /** 오늘의 `YYYY-MM-DD` */
  todayDateKey: string;
  colors: ThemeColors;
  onEdit: (routine: Routine) => void;
}

/** 이번 주(월~일) 달성 현황 화면 */
export function WeekScreen({
  routines,
  completions,
  todayDateKey,
  colors,
  onEdit,
}: WeekScreenProps) {
  const today = useMemo(() => fromDateKey(todayDateKey), [todayDateKey]);
  const days = useMemo(() => getWeekDays(today), [today]);
  const summary = useMemo(
    () => getWeekSummary(routines, completions, days),
    [routines, completions, days],
  );
  const dayActivity = useMemo(
    () =>
      days.map((day) =>
        routines.some((routine) =>
          isCompleted(completions, day.dateKey, routine.id),
        ),
      ),
    [days, routines, completions],
  );

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={[styles.eyebrow, { color: colors.secondaryLabel }]}>
          이번 주
        </Text>
        <Text style={[styles.title, { color: colors.label }]}>
          주간 달성 현황
        </Text>
        <Text style={[styles.date, { color: colors.secondaryLabel }]}>
          {formatWeekRange(today)} · 월~일
        </Text>
      </View>

      <View style={[styles.summaryCard, { backgroundColor: colors.card }]}>
        <View style={styles.summaryTop}>
          <Text style={[styles.summaryCaption, { color: colors.secondaryLabel }]}>
            이번 주 달성
          </Text>
          <Text style={[styles.summaryPercent, { color: colors.secondaryLabel }]}>
            {Math.round(summary.ratio * 100)}%
          </Text>
        </View>
        <View style={styles.summaryCountRow}>
          <Text style={[styles.summaryNumber, { color: colors.label }]}>
            {summary.totalCompleted}
          </Text>
          <Text style={[styles.summaryTotal, { color: colors.secondaryLabel }]}>
            {' '}
            / {summary.totalGoal}회 목표
          </Text>
        </View>
        <ProgressBar
          ratio={summary.ratio}
          color={colors.success}
          trackColor={colors.track}
          height={10}
        />
        <Text style={[styles.summaryDetail, { color: colors.secondaryLabel }]}>
          목표 달성 {summary.routinesAchieved}개 · {summary.activeDays}일 활동 ·{' '}
          루틴 {summary.routinesTotal}개
        </Text>
      </View>

      <WeekStrip days={days} dayActivity={dayActivity} colors={colors} />

      <Text style={[styles.sectionTitle, { color: colors.secondaryLabel }]}>
        루틴별 달성
      </Text>

      {routines.length === 0 ? (
        <View style={[styles.emptyCard, { backgroundColor: colors.card }]}>
          <Text style={[styles.emptyTitle, { color: colors.label }]}>
            이번 주에 기록할 루틴이 없어요
          </Text>
          <Text style={[styles.emptyBody, { color: colors.secondaryLabel }]}>
            '오늘' 화면에서 루틴을 추가하면 여기에서 요일별 달성 도트와
            주간 횟수를 볼 수 있어요.
          </Text>
        </View>
      ) : (
        routines.map((routine) => (
          <WeekRoutineCard
            key={routine.id}
            routine={routine}
            progress={getRoutineWeekProgress(routine, completions, days)}
            days={days}
            colors={colors}
            onEdit={() => onEdit(routine)}
          />
        ))
      )}

      <Text style={[styles.hint, { color: colors.tertiaryLabel }]}>
        카드를 누르면 루틴을 수정할 수 있어요. 주간 집계는 월요일 0시에 새로
        시작해요.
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
  eyebrow: {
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
  summaryCard: {
    borderRadius: RADIUS.card,
    padding: 18,
    gap: 10,
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryCaption: {
    fontSize: 13,
    fontWeight: '600',
  },
  summaryPercent: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  summaryCountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  summaryNumber: {
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
  },
  summaryTotal: {
    fontSize: 17,
    fontWeight: '600',
  },
  summaryDetail: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 4,
    marginTop: 6,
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
  hint: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 17,
    marginTop: 2,
  },
});

import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { routinePointColor } from '../constants/emojiPalette';
import type { CompletionLog, Routine } from '../models/types';
import { SCREEN_PADDING, useTheme } from '../theme';
import { WEEKDAY_LABELS, fromDateKey, weekdayIndex } from '../utils/date';
import { getDayProgress, isCompleted } from '../utils/week';
import { RoutineRow } from '../components/RoutineRow';

interface TodayScreenProps {
  routines: Routine[];
  completions: CompletionLog;
  /** 오늘의 `YYYY-MM-DD` */
  todayDateKey: string;
  /** 플로팅 탭바에 가리지 않도록 주는 아래 여백 */
  bottomPadding: number;
  onToggle: (routineId: string) => void;
  onEdit: (routine: Routine) => void;
}

/**
 * 오늘 화면 — 레퍼런스처럼 큰 요약 카드 없이
 * 작은 연도 · 굵은 날짜 · 오른쪽 카운터, 그리고 헤어라인으로 나눈 루틴 목록만.
 */
export function TodayScreen({
  routines,
  completions,
  todayDateKey,
  bottomPadding,
  onToggle,
  onEdit,
}: TodayScreenProps) {
  const { colors } = useTheme();
  const today = useMemo(() => fromDateKey(todayDateKey), [todayDateKey]);
  const dayProgress = useMemo(
    () => getDayProgress(routines, completions, todayDateKey),
    [routines, completions, todayDateKey],
  );

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={[styles.year, { color: colors.secondaryLabel }]}>
          {today.getFullYear()}
        </Text>
        <View style={styles.headerRow}>
          <Text style={[styles.date, { color: colors.label }]}>
            {today.getMonth() + 1}.{today.getDate()}{' '}
            <Text style={[styles.weekday, { color: colors.secondaryLabel }]}>
              {WEEKDAY_LABELS[weekdayIndex(today)]}
            </Text>
          </Text>
          <Text style={[styles.counter, { color: colors.tertiaryLabel }]}>
            <Text style={{ color: colors.label, fontWeight: '700' }}>
              {dayProgress.completed}
            </Text>
            {' / '}
            {dayProgress.total}
          </Text>
        </View>
      </View>

      {routines.length === 0 ? (
        <View style={styles.empty}>
          <Text style={[styles.emptyTitle, { color: colors.label }]}>
            아직 루틴이 없어요
          </Text>
          <Text style={[styles.emptyBody, { color: colors.secondaryLabel }]}>
            오른쪽 아래 + 버튼으로 매일 지키고 싶은 일을 추가해 보세요.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {routines.map((routine, index) => (
            <RoutineRow
              key={routine.id}
              routine={routine}
              completed={isCompleted(completions, todayDateKey, routine.id)}
              color={routinePointColor(routine)}
              isFirst={index === 0}
              onToggle={() => onToggle(routine.id)}
              onEdit={() => onEdit(routine)}
            />
          ))}
        </View>
      )}

      {routines.length > 0 ? (
        <Text style={[styles.hint, { color: colors.tertiaryLabel }]}>
          길게 누르면 수정할 수 있어요
        </Text>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 10,
  },
  header: {
    paddingTop: 8,
    paddingBottom: 18,
    gap: 2,
  },
  year: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  date: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -1.2,
    fontVariant: ['tabular-nums'],
  },
  weekday: {
    fontSize: 20,
    fontWeight: '600',
    letterSpacing: -0.4,
  },
  counter: {
    fontSize: 15,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  list: {
    marginTop: 2,
  },
  empty: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  emptyBody: {
    fontSize: 13.5,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 20,
  },
  hint: {
    fontSize: 11.5,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 22,
  },
});

import { StyleSheet, Text, View } from 'react-native';

import { RADIUS, type ThemeColors } from '../theme';
import type { DayProgress, WeekSummary } from '../utils/week';
import { ProgressBar } from './ProgressBar';

interface TodaySummaryCardProps {
  dayProgress: DayProgress;
  weekSummary: WeekSummary;
  colors: ThemeColors;
}

/** 오늘 화면 맨 위의 요약 카드 */
export function TodaySummaryCard({
  dayProgress,
  weekSummary,
  colors,
}: TodaySummaryCardProps) {
  const percent = Math.round(dayProgress.ratio * 100);

  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <View style={styles.topRow}>
        <Text style={[styles.caption, { color: colors.secondaryLabel }]}>
          오늘의 달성
        </Text>
        <Text
          style={[
            styles.percent,
            { color: dayProgress.allDone ? colors.success : colors.secondaryLabel },
          ]}
        >
          {percent}%
        </Text>
      </View>

      <View style={styles.countRow}>
        <Text
          style={[
            styles.bigNumber,
            { color: dayProgress.allDone ? colors.success : colors.label },
          ]}
        >
          {dayProgress.completed}
        </Text>
        <Text style={[styles.totalNumber, { color: colors.secondaryLabel }]}>
          {' '}
          / {dayProgress.total} 완료
        </Text>
      </View>

      <ProgressBar
        ratio={dayProgress.ratio}
        color={dayProgress.allDone ? colors.success : colors.tint}
        trackColor={colors.track}
        height={10}
      />

      <Text style={[styles.weekLine, { color: colors.secondaryLabel }]}>
        {dayProgress.allDone && dayProgress.total > 0
          ? '오늘 루틴을 모두 완료했어요 🎉  '
          : ''}
        이번 주 {weekSummary.totalCompleted} / {weekSummary.totalGoal}회 ·{' '}
        {weekSummary.activeDays}일 활동
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.card,
    padding: 18,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  caption: {
    fontSize: 13,
    fontWeight: '600',
  },
  percent: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  bigNumber: {
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
  },
  totalNumber: {
    fontSize: 17,
    fontWeight: '600',
  },
  weekLine: {
    fontSize: 12.5,
    fontWeight: '500',
  },
});

import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../theme';
import type { DayProgress, WeekSummary } from '../utils/week';
import { GlassSurface } from './Glass';
import { ProgressBar } from './ProgressBar';

interface TodaySummaryCardProps {
  dayProgress: DayProgress;
  weekSummary: WeekSummary;
}

/** 오늘 화면 맨 위의 요약 카드 (유리) */
export function TodaySummaryCard({ dayProgress, weekSummary }: TodaySummaryCardProps) {
  const { colors } = useTheme();
  const percent = Math.round(dayProgress.ratio * 100);
  const allDone = dayProgress.allDone && dayProgress.total > 0;

  return (
    <GlassSurface tint contentStyle={styles.card}>
      <View style={styles.topRow}>
        <Text style={[styles.caption, { color: colors.secondaryLabel }]}>오늘의 달성</Text>
        <Text style={[styles.weekLine, { color: colors.secondaryLabel }]}>
          이번 주 <Text style={{ color: colors.label, fontWeight: '700' }}>
            {weekSummary.totalCompleted}/{weekSummary.totalGoal}
          </Text>
          회 · {weekSummary.activeDays}일 활동
        </Text>
      </View>

      <View style={styles.countRow}>
        <Text
          style={[styles.bigNumber, { color: allDone ? colors.success : colors.label }]}
        >
          {dayProgress.completed}
        </Text>
        <Text style={[styles.totalNumber, { color: colors.secondaryLabel }]}>
          / {dayProgress.total} 완료
        </Text>
        <View style={styles.spacer} />
        <Text style={[styles.percent, { color: allDone ? colors.success : colors.label }]}>
          {percent}%
        </Text>
      </View>

      <ProgressBar
        ratio={dayProgress.ratio}
        color={allDone ? colors.success : colors.tint}
        gradient={allDone ? undefined : colors.tintGradient}
        trackColor={colors.track}
        borderColor={colors.hairline}
        height={7}
      />
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 6,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  caption: {
    fontSize: 12,
    fontWeight: '700',
  },
  weekLine: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  bigNumber: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  totalNumber: {
    fontSize: 14,
    fontWeight: '600',
    paddingLeft: 4,
  },
  spacer: {
    flex: 1,
  },
  percent: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
});

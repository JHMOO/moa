import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { CompletionLog } from '../models/types';
import { useTheme } from '../theme';
import { isRoutineDone, type MonthCell, type RoutinePeriodStat } from '../utils/periods';

interface StatMonthTileProps {
  stat: RoutinePeriodStat;
  /** 이번 달 7열 그리드 (달 시작 전 빈칸은 null) */
  monthGrid: Array<MonthCell | null>;
  completions: CompletionLog;
  /** 타일 폭 — 2열 그리드라 화면 반폭을 꽉 채운다 */
  width: number;
  onEdit: () => void;
}

const PADDING = 12;
const GAP = 3;

/**
 * 달성률 › 월간 뷰의 루틴 타일 (2열 컴팩트 타일).
 * 이름·%·한 달 사각 칸만 남긴 회색 면 타일 — 완료한 날은 루틴 포인트 컬러로 채운다.
 */
export function StatMonthTile({
  stat,
  monthGrid,
  completions,
  width,
  onEdit,
}: StatMonthTileProps) {
  const { colors } = useTheme();
  const percent = Math.round(stat.ratio * 100);
  const cell = Math.max(8, Math.floor((width - PADDING * 2 - GAP * 6) / 7));

  const weeks: Array<Array<MonthCell | null>> = [];
  for (let index = 0; index < monthGrid.length; index += 7) {
    weeks.push(monthGrid.slice(index, index + 7));
  }

  return (
    <Pressable
      onPress={onEdit}
      accessibilityRole="button"
      accessibilityLabel={`${stat.routine.title}, ${stat.count} / ${stat.denominator}일, ${percent}%`}
      accessibilityHint="두 번 탭하면 루틴을 수정합니다."
      style={({ pressed }) => [
        styles.card,
        {
          width,
          backgroundColor: colors.surface,
          borderColor: colors.separator,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <View style={styles.headRow}>
        <Text numberOfLines={1} style={[styles.title, { color: colors.label }]}>
          {stat.routine.emoji} {stat.routine.title}
        </Text>
        <Text
          style={[
            styles.percent,
            { color: stat.isGoalReached ? stat.color : colors.secondaryLabel },
          ]}
        >
          {percent}%
        </Text>
      </View>

      <View style={styles.grid}>
        {weeks.map((week, weekIndex) => (
          <View key={`week-${weekIndex}`} style={styles.weekRow}>
            {week.map((day, dayIndex) => {
              if (!day) {
                return (
                  <View
                    key={`empty-${weekIndex}-${dayIndex}`}
                    style={{ width: cell, height: cell }}
                  />
                );
              }
              const done = isRoutineDone(completions, day.dateKey, stat.routine.id);
              return (
                <View
                  key={day.dateKey}
                  style={{
                    width: cell,
                    height: cell,
                    borderRadius: 2.5,
                    backgroundColor: done ? stat.color : colors.track,
                    opacity: !done && day.isFuture ? 0.4 : 1,
                  }}
                />
              );
            })}
          </View>
        ))}
      </View>

      <Text style={[styles.count, { color: colors.tertiaryLabel }]}>
        {stat.count} / {stat.denominator}일
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth * 2,
    padding: PADDING,
    gap: 9,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.25,
  },
  percent: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  grid: {
    gap: GAP,
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  count: {
    fontSize: 10.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});

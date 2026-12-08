import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { emojiFont } from '../constants/emojiFont';

import type { CompletionLog, Routine } from '../models/types';
import { useTheme } from '../theme';
import { isRoutineDone, type MonthCell, type RoutinePeriodStat } from '../utils/periods';
import { isRestDay } from '../utils/targets';
import { useDoneIntensity, useTargetFailed } from './DoneIntensity';

interface StatMonthTileProps {
  stat: RoutinePeriodStat;
  /** 이번 달 7열 그리드 (달 시작 전 빈칸은 null) */
  monthGrid: Array<MonthCell | null>;
  completions: CompletionLog;
  /** 타일 폭 — 2열 그리드라 화면 반폭을 꽉 채운다 */
  width: number;
  onEdit: (routine: Routine) => void;
}

const PADDING = 12;
const GAP = 3;

/**
 * 달성률 › 월간 뷰의 루틴 타일 (2열 컴팩트 타일).
 * 이름·%·한 달 사각 칸만 남긴 회색 면 타일 — 완료한 날은 루틴 포인트 컬러로 채운다.
 *
 * 주·월을 오가도 같은 타일이 다시 계산되지 않도록 `memo`로 감싸고,
 * 주 단위로 자르는 계산은 `useMemo`로 한 번만 한다.
 */
export const StatMonthTile = memo(function StatMonthTile({
  stat,
  monthGrid,
  completions,
  width,
  onEdit,
}: StatMonthTileProps) {
  const { colors, neu } = useTheme();
  const intensity = useDoneIntensity();
  const isFailed = useTargetFailed();
  const percent = Math.round(stat.ratio * 100);
  const cell = Math.max(8, Math.floor((width - PADDING * 2 - GAP * 6) / 7));

  const weeks = useMemo(() => {
    const rows: Array<Array<{ cell: MonthCell; done: boolean; resting: boolean } | null>> = [];
    for (let index = 0; index < monthGrid.length; index += 7) {
      rows.push(
        monthGrid.slice(index, index + 7).map((day) =>
          day
            ? {
                cell: day,
                done: isRoutineDone(completions, day.dateKey, stat.routine.id),
                resting: isRestDay(stat.routine, day.dateKey),
              }
            : null,
        ),
      );
    }
    return rows;
  }, [monthGrid, completions, stat.routine]);

  return (
    <Pressable
      // 달성률 탭에서는 수정하지 않는다 — 수정은 루틴 탭에서만
      disabled
      accessibilityLabel={`${stat.routine.title}, ${stat.count} / ${stat.denominator}일, ${percent}%`}
      style={({ pressed }) => [
        styles.card,
        {
          width,
          backgroundColor: colors.surface,
          borderColor: colors.separator,
          opacity: pressed ? 0.8 : 1,
        },
        neu && { ...neu.raised, borderWidth: 0 },
      ]}
    >
      <View style={styles.headRow}>
        <Text numberOfLines={1} style={[styles.title, { color: colors.label }]}>
          <Text style={emojiFont()}>{stat.routine.emoji}</Text> {stat.routine.title}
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
              return (
                <View
                  key={day.cell.dateKey}
                  style={{
                    width: cell,
                    height: cell,
                    borderRadius: 2.5,
                    backgroundColor: day.done
                      ? stat.color
                      : isFailed(stat.routine.id, day.cell.dateKey)
                        ? colors.danger
                        : colors.track,
                    // 쉬는 날(안 함)은 미래 칸처럼 옅게 — '안 한 날'로 보이지 않게
                    opacity: day.done
                      ? intensity(stat.routine.id, day.cell.dateKey)
                      : day.cell.isFuture || day.resting || day.cell.dateKey < stat.startKey
                        ? 0.4
                        : 1,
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
});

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

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { withAlpha } from '../constants/emojiPalette';
import type { CompletionLog } from '../models/types';
import { useTheme } from '../theme';
import { GlassSurface } from './Glass';
import {
  isRoutineDone,
  type MonthCell,
  type RoutinePeriodStat,
} from '../utils/periods';

interface StatMonthTileProps {
  stat: RoutinePeriodStat;
  /** 이번 달 7열 그리드 (달 시작 전 빈칸은 null) */
  monthGrid: Array<MonthCell | null>;
  completions: CompletionLog;
  /** 타일 폭 — 2열 그리드라 화면 반폭을 꽉 채운다 */
  width: number;
  onEdit: () => void;
}

const PADDING = 11;
const GAP = 3;

/**
 * 달성률 › 월간 뷰의 루틴 타일 (2열 정사각 타일 그리드).
 *
 * 7열 달력이 카드 폭을 꽉 채우도록 칸 크기를 폭에서 계산한다.
 * 완료한 날은 그 루틴 이모지의 포인트 컬러로 채운 사각 타일이 된다.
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

  const inner = width - PADDING * 2;
  const cell = Math.max(8, Math.floor((inner - GAP * 6) / 7));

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
      style={{ width }}
    >
      {({ pressed }) => (
        <View style={{ opacity: pressed ? 0.9 : 1 }}>
          <GlassSurface
            radius={18}
            intensity={50}
            contentStyle={[styles.card, { padding: PADDING }]}
          >
            <View style={styles.headRow}>
              <View
                style={[
                  styles.emojiBubble,
                  {
                    backgroundColor: withAlpha(stat.color, 0.16),
                    borderColor: withAlpha(stat.color, 0.34),
                  },
                ]}
              >
                <Text style={styles.emoji}>{stat.routine.emoji}</Text>
              </View>
              <Text numberOfLines={1} style={[styles.title, { color: colors.label }]}>
                {stat.routine.title}
              </Text>
            </View>

            <View style={styles.metaRow}>
              <Text style={[styles.count, { color: colors.secondaryLabel }]}>
                <Text
                  style={{
                    color: stat.isGoalReached ? stat.color : colors.label,
                    fontWeight: '800',
                  }}
                >
                  {stat.count}
                </Text>
                {' / '}
                {stat.denominator}일
              </Text>
              <View
                style={[
                  styles.percentPill,
                  {
                    backgroundColor: withAlpha(stat.color, 0.16),
                    borderColor: withAlpha(stat.color, 0.38),
                  },
                ]}
              >
                <Text style={[styles.percentText, { color: stat.color }]}>{percent}%</Text>
              </View>
            </View>

            <View style={styles.weekHeader}>
              {['월', '화', '수', '목', '금', '토', '일'].map((label) => (
                <Text
                  key={label}
                  style={[styles.weekHeaderLabel, { color: colors.tertiaryLabel }]}
                >
                  {label}
                </Text>
              ))}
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
                          borderRadius: Math.max(3, Math.round(cell * 0.2)),
                          backgroundColor: done ? stat.color : colors.track,
                          opacity: !done && day.isFuture ? 0.45 : 1,
                          borderWidth: day.isToday ? 1.4 : 0,
                          borderColor: colors.tint,
                        }}
                      />
                    );
                  })}
                </View>
              ))}
            </View>
          </GlassSurface>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 6,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  emojiBubble: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 13,
  },
  title: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    letterSpacing: -0.25,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  count: {
    fontSize: 10.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  percentPill: {
    minWidth: 38,
    paddingHorizontal: 6,
    height: 18,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  percentText: {
    fontSize: 10,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  weekHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 1,
  },
  weekHeaderLabel: {
    fontSize: 8.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  grid: {
    gap: GAP,
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});

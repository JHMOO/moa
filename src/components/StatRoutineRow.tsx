import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { withAlpha } from '../constants/emojiPalette';
import type { CompletionLog } from '../models/types';
import { SCREEN_PADDING, useTheme } from '../theme';
import {
  isRoutineDone,
  type GrassWeek,
  type RoutinePeriodStat,
} from '../utils/periods';
import type { WeekDay } from '../utils/week';

interface StatRoutineRowProps {
  stat: RoutinePeriodStat;
  /** 주간 · 연간 (월간은 2열 타일 그리드가 따로 그린다) */
  period: 'week' | 'year';
  days: WeekDay[];
  yearWeeks: GrassWeek[];
  completions: CompletionLog;
  isFirst: boolean;
  onEdit: () => void;
}

const CARD_PADDING = 12;

/** 주간: 월~일 도트 */
function WeekDots({
  stat,
  days,
  completions,
}: {
  stat: RoutinePeriodStat;
  days: WeekDay[];
  completions: CompletionLog;
}) {
  const { colors } = useTheme();

  return (
    <View style={styles.weekRow}>
      {days.map((day) => {
        const done = isRoutineDone(completions, day.dateKey, stat.routine.id);
        return (
          <View key={day.dateKey} style={styles.weekCell}>
            <Text
              style={[
                styles.weekLabel,
                { color: day.isToday ? colors.label : colors.tertiaryLabel },
              ]}
            >
              {day.weekdayLabel}
            </Text>
            <View
              style={[
                styles.weekDot,
                {
                  backgroundColor: done
                    ? stat.color
                    : day.isToday
                      ? colors.tintSoft
                      : 'transparent',
                  borderColor: done
                    ? stat.color
                    : day.isToday
                      ? colors.tint
                      : colors.hairline,
                  opacity: !done && day.isFuture ? 0.4 : 1,
                },
              ]}
            >
              {done ? <Text style={styles.weekCheck}>✓</Text> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** 연간: 올해 52~53주 × 7요일 잔디 */
function YearGrass({
  stat,
  yearWeeks,
  completions,
}: {
  stat: RoutinePeriodStat;
  yearWeeks: GrassWeek[];
  completions: CompletionLog;
}) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();

  const available = width - SCREEN_PADDING * 2 - CARD_PADDING * 2;
  const gap = 1.4;
  const raw = (available - gap * (yearWeeks.length - 1)) / yearWeeks.length;
  const cell = Math.max(3, Math.min(6, Math.round(raw * 10) / 10));

  return (
    <View>
      <View style={[styles.grassRow, { gap }]}>
        {yearWeeks.map((week) => (
          <View key={week.weekKey} style={{ gap }}>
            {week.days.map((day) => {
              const done = day.inYear && isRoutineDone(completions, day.dateKey, stat.routine.id);
              return (
                <View
                  key={day.dateKey}
                  style={{
                    width: cell,
                    height: cell,
                    borderRadius: Math.max(1, cell / 4),
                    backgroundColor: done ? stat.color : colors.track,
                    opacity: !day.inYear ? 0 : !done && day.isFuture ? 0.4 : 1,
                    borderWidth: day.isToday ? 0.8 : 0,
                    borderColor: colors.label,
                  }}
                />
              );
            })}
          </View>
        ))}
      </View>
      <View style={styles.grassLegend}>
        <Text style={[styles.grassLegendText, { color: colors.tertiaryLabel }]}>1월</Text>
        <Text style={[styles.grassLegendText, { color: colors.tertiaryLabel }]}>6월</Text>
        <Text style={[styles.grassLegendText, { color: colors.tertiaryLabel }]}>12월</Text>
      </View>
    </View>
  );
}

/**
 * 달성률 화면의 루틴 한 줄 (주간 · 연간).
 * 상단에 이름·달성 횟수·%를 한 줄로 붙이고, 아래에 기간별 시각화를 둔다.
 * 유리 카드 안에서 행 사이는 1px 구분선으로 끊는다.
 */
export function StatRoutineRow({
  stat,
  period,
  days,
  yearWeeks,
  completions,
  isFirst,
  onEdit,
}: StatRoutineRowProps) {
  const { colors } = useTheme();
  const percent = Math.round(stat.ratio * 100);

  return (
    <View>
      {!isFirst ? <View style={[styles.separator, { backgroundColor: colors.separator }]} /> : null}
      <Pressable
        onPress={onEdit}
        accessibilityRole="button"
        accessibilityLabel={`${stat.routine.title}, ${stat.count} / ${stat.denominator}${period === 'week' ? '회' : '일'}, ${percent}%`}
        accessibilityHint="두 번 탭하면 루틴을 수정합니다."
        style={({ pressed }) => [
          styles.wrap,
          { backgroundColor: pressed ? colors.tintSoft : 'transparent' },
        ]}
      >
        <View style={styles.headerRow}>
          <View style={[styles.accent, { backgroundColor: stat.color }]} />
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
          <Text style={[styles.count, { color: colors.secondaryLabel }]}>
            <Text style={{ color: stat.isGoalReached ? stat.color : colors.label, fontWeight: '800' }}>
              {stat.count}
            </Text>
            {' / '}
            {stat.denominator}
            {period === 'week' ? '회' : '일'}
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

        {period === 'week' ? (
          <WeekDots stat={stat} days={days} completions={completions} />
        ) : (
          <YearGrass stat={stat} yearWeeks={yearWeeks} completions={completions} />
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: CARD_PADDING,
    paddingVertical: 7,
    gap: 5,
  },
  separator: {
    position: 'absolute',
    top: 0,
    right: CARD_PADDING,
    height: 1,
    left: CARD_PADDING,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  accent: {
    width: 3,
    height: 24,
    borderRadius: 2,
  },
  emojiBubble: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 16,
  },
  title: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '700',
    letterSpacing: -0.25,
  },
  count: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  percentPill: {
    minWidth: 44,
    paddingHorizontal: 7,
    height: 22,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  percentText: {
    fontSize: 11.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 10,
  },
  weekCell: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  weekLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
  weekDot: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekCheck: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  grassRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  grassLegend: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 3,
    paddingRight: 2,
  },
  grassLegendText: {
    fontSize: 9,
    fontWeight: '600',
  },
});

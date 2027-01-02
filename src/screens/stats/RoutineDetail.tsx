import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { CARD_GAP, cardWidthFor } from '../../components/RoutineCard';
import { WaterBubble } from '../../components/WaterBubble';
import { emojiFont } from '../../constants/emojiFont';
import { routinePointColor } from '../../constants/emojiPalette';
import type { CompletionLog, CountLog, ISODateKey, Routine } from '../../models/types';
import { useTheme } from '../../theme';
import { routineDayFill, routineMonthSummary } from '../../utils/dashboard';
import { WEEKDAY_LABELS, toDateKey } from '../../utils/date';
import { getMonthGrid, type MonthCell } from '../../utils/periods';
import { getRoutineStreakCached } from '../../utils/streak';
import { hasTarget, isRestDay } from '../../utils/targets';
import { StatCard } from './DashboardCards';
import type { StatCardData } from './dashboardData';

/** 루틴 목표 한 줄 — `매일 8회 이상`, `주 3회`, `주 5회 · 하루 2회 이상` */
export function routineGoalText(routine: Routine): string {
  const rest = routine.restDays?.length ?? 0;
  const base =
    routine.weeklyGoal >= 7 ? (rest ? `주 ${7 - rest}회` : '매일') : `주 ${routine.weeklyGoal}회`;
  if (!hasTarget(routine)) return base;
  const mode = routine.targetMode === 'atMost' ? '이하' : '이상';
  return base === '매일'
    ? `매일 ${routine.dailyTarget}회 ${mode}`
    : `${base} · 하루 ${routine.dailyTarget}회 ${mode}`;
}

/**
 * 루틴 세부 — 큰 이모지 · 이름 · 목표, 그 루틴 색으로 물이 찬 한 달 달력, 기록 3칸.
 * 보기 전용이다 (달성률 탭에서는 루틴을 고치지 않는다).
 */
export function RoutineDetailBody({
  routine,
  completions,
  counts,
  startKey,
  today,
  initialMonth,
  width,
}: {
  routine: Routine;
  completions: CompletionLog;
  counts: CountLog | undefined;
  startKey: ISODateKey | '';
  today: Date;
  /** 처음 보여 줄 달 (그 달 아무 날) */
  initialMonth: Date;
  /** 본문 폭 */
  width: number;
}) {
  const { colors, neu } = useTheme();
  const color = routinePointColor(routine);
  const [month, setMonth] = useState(
    () => new Date(initialMonth.getFullYear(), initialMonth.getMonth(), 1),
  );
  const isThisMonth =
    month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth();
  const todayKey = toDateKey(today);

  const weeks = useMemo(() => {
    const grid = getMonthGrid(month, today);
    const rows: Array<Array<MonthCell | null>> = [];
    for (let index = 0; index < grid.length; index += 7) rows.push(grid.slice(index, index + 7));
    return rows;
  }, [month, today]);

  const monthStartKey = toDateKey(month);
  const monthLastKey = toDateKey(new Date(month.getFullYear(), month.getMonth() + 1, 0));
  const summary = useMemo(
    () =>
      routineMonthSummary(
        routine,
        completions,
        counts,
        monthStartKey,
        monthLastKey,
        todayKey,
        startKey,
      ),
    [routine, completions, counts, monthStartKey, monthLastKey, todayKey, startKey],
  );
  const streak = getRoutineStreakCached(routine, completions, today);

  const cards: StatCardData[] = [
    {
      key: 'streak',
      emoji: '🔥',
      meta: '지금',
      value: `${streak.count}${streak.unit}`,
      foot: '연속 기록',
    },
    {
      key: 'perfect',
      emoji: routine.emoji,
      meta: `${summary.days}일 중`,
      value: `${summary.done}일`,
      foot: '목표 달성',
    },
    summary.average !== null
      ? {
          key: 'weak',
          emoji: '📈',
          meta: `${routine.dailyTarget ?? 1}회${routine.targetMode === 'atMost' ? ' 이하' : ''} 목표`,
          value: `${summary.average}회`,
          foot: '하루 평균',
        }
      : {
          key: 'weak',
          emoji: '✅',
          meta: `${summary.done}/${summary.days}일`,
          value: `${summary.days === 0 ? 0 : Math.round((summary.done / summary.days) * 100)}%`,
          foot: '완료율',
        },
  ];

  const inner = width - 28;
  const size = Math.min(38, Math.floor(inner / 7 - 8));
  const cardWidth = cardWidthFor(width);
  const shift = (direction: -1 | 1) =>
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + direction, 1));
  const canPrev = startKey === '' || startKey < monthStartKey;

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Text style={[styles.emoji, emojiFont()]}>{routine.emoji}</Text>
        <Text
          numberOfLines={2}
          accessibilityRole="header"
          style={[styles.title, { color: colors.label }]}
        >
          {routine.title}
        </Text>
        <View style={styles.subRow}>
          <Text numberOfLines={1} style={[styles.sub, { color: colors.secondaryLabel }]}>
            {routineGoalText(routine)} · {month.getFullYear()}년 {month.getMonth() + 1}월
          </Text>
          <View style={styles.monthNav}>
            <Pressable
              onPress={() => shift(-1)}
              disabled={!canPrev}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="이전 달"
              style={({ pressed }) => ({ opacity: !canPrev ? 0.3 : pressed ? 0.5 : 1 })}
            >
              <Ionicons name="chevron-back" size={20} color={colors.tint} />
            </Pressable>
            <Pressable
              onPress={() => shift(1)}
              disabled={isThisMonth}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="다음 달"
              style={({ pressed }) => ({ opacity: isThisMonth ? 0.3 : pressed ? 0.5 : 1 })}
            >
              <Ionicons name="chevron-forward" size={20} color={colors.tint} />
            </Pressable>
          </View>
        </View>
      </View>

      <View
        style={[
          styles.calendar,
          { backgroundColor: neu ? colors.background : colors.surface },
          neu ? neu.raised : null,
        ]}
      >
        <View style={styles.row}>
          {WEEKDAY_LABELS.map((label) => (
            <Text
              key={label}
              allowFontScaling={false}
              style={[styles.weekday, { color: colors.secondaryLabel }]}
            >
              {label}
            </Text>
          ))}
        </View>
        {weeks.map((week, weekIndex) => (
          <View key={weekIndex} style={styles.row}>
            {week.map((cell, cellIndex) => {
              if (!cell) return <View key={`blank-${cellIndex}`} style={styles.cell} />;
              const before = startKey !== '' && cell.dateKey < startKey;
              const fill =
                cell.isFuture || before
                  ? 0
                  : routineDayFill(routine, completions, counts, cell.dateKey);
              const resting = fill === 0 && isRestDay(routine, cell.dateKey);
              return (
                <View
                  key={cell.dateKey}
                  style={styles.cell}
                  accessibilityLabel={`${cell.day}일${
                    fill >= 1 ? ', 달성' : fill > 0 ? `, ${Math.round(fill * 100)}%` : ''
                  }${resting ? ', 쉬는 날' : ''}`}
                >
                  <WaterBubble
                    size={size}
                    fontSize={15}
                    ratio={fill}
                    color={color}
                    label={cell.day}
                    ring={cell.isToday}
                    future={cell.isFuture || before}
                    dim={resting}
                  />
                </View>
              );
            })}
          </View>
        ))}
      </View>

      <View style={styles.statRow}>
        {cards.map((card) => (
          <StatCard key={card.key} data={card} width={cardWidth} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 14,
  },
  head: {
    gap: 4,
    marginBottom: 2,
  },
  emoji: {
    fontSize: 44,
    lineHeight: 52,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.8,
    lineHeight: 36,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sub: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  monthNav: {
    flexDirection: 'row',
    gap: 16,
  },
  calendar: {
    borderRadius: 20,
    padding: 14,
    gap: 2,
  },
  row: {
    flexDirection: 'row',
  },
  weekday: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  cell: {
    flex: 1,
    alignItems: 'center',
  },
  statRow: {
    flexDirection: 'row',
    gap: CARD_GAP,
  },
});

import { memo, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { emojiFont } from '../constants/emojiFont';

import type { CompletionLog, Routine } from '../models/types';
import { useTheme } from '../theme';
import { startOfDay, toDateKey } from '../utils/date';
import type { RoutinePeriodStat } from '../utils/periods';
import { isRestDay } from '../utils/targets';
import { useDoneIntensity, useTargetFailed } from './DoneIntensity';

interface YearRoutineRowProps {
  stat: RoutinePeriodStat;
  completions: CompletionLog;
  /** 기준 연도 (보고 있는 해) */
  reference: Date;
  /** '오늘' — 과거 연도를 볼 때 미래 날짜를 흐리게 칠하는 기준 */
  today: Date;
  isFirst: boolean;
  onEdit: (routine: Routine) => void;
}

/** 왼쪽 월 이름 열 폭 */
const LABEL_WIDTH = 26;
/** 칸 사이 간격 */
const GAP = 3;
const COLUMNS = 31;

/**
 * 달성률 › 연간 뷰의 루틴 한 블록.
 * 12개월 × 31일 도트 매트릭스 — 완료한 날은 그 루틴의 이모지 포인트 컬러로 채운다.
 * 칸 크기는 실제 폭을 재서 31칸이 딱 맞도록 계산한다.
 *
 * 12 × 31 = 372칸이라 매 렌더마다 다시 계산하면 무겁다.
 * 그래서 (연도 · 완료 기록 · 루틴)이 바뀔 때만 달력 칸을 `useMemo`로 만들고,
 * 컴포넌트는 `memo`로 감싸 다른 루틴의 변경에 다시 그리지 않는다.
 */
export const YearRoutineRow = memo(function YearRoutineRow({
  stat,
  completions,
  reference,
  today,
  isFirst,
  onEdit,
}: YearRoutineRowProps) {
  const { colors } = useTheme();
  const intensity = useDoneIntensity();
  const isFailed = useTargetFailed();
  const [width, setWidth] = useState(0);

  const year = reference.getFullYear();
  const todayStart = useMemo(() => startOfDay(today), [today]);
  const percent = Math.round(stat.ratio * 100);

  const dot =
    width > 0 ? Math.max(2.5, Math.floor((width - LABEL_WIDTH - GAP * COLUMNS) / COLUMNS)) : 0;

  /** 이 루틴의 완료 날짜만 모은 집합 — 372번의 키 조회를 한 번의 Set 조회로 */
  const doneDays = useMemo(() => {
    const suffix = `#${stat.routine.id}`;
    const set = new Set<string>();
    for (const key of Object.keys(completions)) {
      if (key.endsWith(suffix)) set.add(key.slice(0, 10));
    }
    return set;
  }, [completions, stat.routine.id]);

  /** 12개월 × 31일 칸 — 연도나 완료 기록이 바뀔 때만 다시 만든다 */
  const months = useMemo(() => {
    return Array.from({ length: 12 }, (_, monthIndex) => {
      const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
      return {
        monthIndex,
        days: Array.from({ length: COLUMNS }, (_, dayIndex) => {
          if (dayIndex >= daysInMonth) return null;
          const date = new Date(year, monthIndex, dayIndex + 1);
          return {
            dateKey: toDateKey(date),
            done: doneDays.has(toDateKey(date)),
            resting: isRestDay(stat.routine, toDateKey(date)),
            // 루틴을 만들기 전 날도 미래 칸처럼 흐리게 (노션 4-2)
            isFuture:
              date.getTime() > todayStart.getTime() ||
              (!doneDays.has(toDateKey(date)) && toDateKey(date) < stat.startKey),
          };
        }),
      };
    });
  }, [year, doneDays, todayStart, stat.routine, stat.startKey]);

  const handleLayout = (event: LayoutChangeEvent) => {
    setWidth(event.nativeEvent.layout.width);
  };

  return (
    <Pressable
      // 달성률 탭에서는 수정하지 않는다 — 수정은 루틴 탭에서만
      disabled
      accessibilityLabel={`${stat.routine.title}, ${stat.count} / ${stat.denominator}일, ${percent}%`}
      style={({ pressed }) => [
        styles.wrap,
        !isFirst && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator },
        { opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <View style={styles.head}>
        <Text numberOfLines={1} style={[styles.title, { color: colors.label }]}>
          <Text style={emojiFont()}>{stat.routine.emoji}</Text> {stat.routine.title}
        </Text>
        <Text style={[styles.meta, { color: colors.secondaryLabel }]}>
          <Text
            style={{
              color: stat.isGoalReached ? stat.color : colors.label,
              fontWeight: '700',
            }}
          >
            {stat.count}일
          </Text>
          {' · '}
          {percent}%
        </Text>
      </View>

      <View style={styles.matrix} onLayout={handleLayout}>
        {dot > 0 ? (
          <>
            <View style={styles.dayHeader}>
              <Text
                style={[styles.dayHeaderText, { left: LABEL_WIDTH, color: colors.tertiaryLabel }]}
              >
                1
              </Text>
              <Text
                style={[
                  styles.dayHeaderText,
                  { left: LABEL_WIDTH + (dot + GAP) * 14, color: colors.tertiaryLabel },
                ]}
              >
                15
              </Text>
              <Text style={[styles.dayHeaderText, { right: 0, color: colors.tertiaryLabel }]}>
                31
              </Text>
            </View>

            {months.map(({ monthIndex, days }) => (
              <View key={monthIndex} style={styles.monthRow}>
                <Text style={[styles.monthLabel, { color: colors.tertiaryLabel }]}>
                  {monthIndex + 1}월
                </Text>
                {days.map((day, dayIndex) =>
                  day ? (
                    <View
                      key={dayIndex}
                      style={{
                        width: dot,
                        height: dot,
                        borderRadius: dot / 2,
                        marginRight: GAP,
                        backgroundColor: day.done
                          ? stat.color
                          : isFailed(stat.routine.id, day.dateKey)
                            ? colors.danger
                            : colors.track,
                        // 쉬는 날(안 함)은 미래 칸처럼 옅게
                        opacity: day.isFuture
                          ? 0.35
                          : day.done
                            ? intensity(stat.routine.id, day.dateKey)
                            : day.resting
                              ? 0.35
                              : 1,
                      }}
                    />
                  ) : (
                    <View key={dayIndex} style={{ width: dot, height: dot, marginRight: GAP }} />
                  ),
                )}
              </View>
            ))}
          </>
        ) : null}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  wrap: {
    paddingVertical: 14,
    gap: 8,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  meta: {
    fontSize: 11.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  matrix: {
    width: '100%',
  },
  dayHeader: {
    height: 12,
    marginBottom: 2,
  },
  dayHeaderText: {
    position: 'absolute',
    fontSize: 9,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  monthLabel: {
    width: LABEL_WIDTH,
    fontSize: 8.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});

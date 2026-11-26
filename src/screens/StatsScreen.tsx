import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import { SegmentedControl } from '../components/SegmentedControl';
import { StatMonthTile } from '../components/StatMonthTile';
import { YearRoutineRow } from '../components/StatRoutineRow';
import { usePageSwipe } from '../hooks/usePageSwipe';
import type { CompletionLog, Routine } from '../models/types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SCREEN_PADDING, fabBottom, useTheme } from '../theme';
import { addDays, fromDateKey, startOfWeek, toDateKey } from '../utils/date';
import {
  STATS_PERIODS,
  getMonthGrid,
  getPeriodStat,
  isRoutineDone,
  type PeriodStat,
  type StatsPeriod,
} from '../utils/periods';
import { getWeekDays, type WeekDay } from '../utils/week';

interface StatsScreenProps {
  routines: Routine[];
  completions: CompletionLog;
  /** 오늘의 `YYYY-MM-DD` */
  todayDateKey: string;
  bottomPadding: number;
  onEdit: (routine: Routine) => void;
}

/** 주간 표 왼쪽 루틴 이름 열 */
const WEEK_TITLE_WIDTH = 108;
/** 월간 2열 타일 사이 간격 */
const TILE_GAP = 10;

const WEEK_ORDINALS = ['첫째', '둘째', '셋째', '넷째', '다섯째', '여섯째'] as const;

/** 지금 보고 있는 기간이 '현재'(이번 주·이번 달·올해)인지 */
function isCurrentPeriod(period: StatsPeriod, reference: Date, today: Date): boolean {
  if (period === 'week') {
    return (
      toDateKey(startOfWeek(reference)) === toDateKey(startOfWeek(today))
    );
  }
  if (period === 'month') {
    return (
      reference.getFullYear() === today.getFullYear() &&
      reference.getMonth() === today.getMonth()
    );
  }
  return reference.getFullYear() === today.getFullYear();
}

/**
 * 달성률 화면 — 주간 / 월간 / 연간.
 *
 * 위쪽 알약 세그먼트로 기간을 고르고, 화면을 좌우로 밀면
 * 이전 주 · 이전 달 · 이전 해로 거슬러 올라간다 (미래로는 가지 않는다).
 * 과거를 보고 있을 때는 헤더에 '이번 주로 / 이번 달로 / 올해로' 버튼이 떠서 한 번에 돌아온다.
 * 같은 기간 세그먼트를 한 번 더 누르면 그 자리에서 현재로 돌아온다 — 두 방법 모두 둔다.
 */
export function StatsScreen({
  routines,
  completions,
  todayDateKey,
  bottomPadding,
  onEdit,
}: StatsScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const [period, setPeriod] = useState<StatsPeriod>('week');

  const today = useMemo(() => fromDateKey(todayDateKey), [todayDateKey]);
  /** 지금 보고 있는 주·달·해를 가리키는 기준 날짜 */
  const [anchor, setAnchor] = useState<Date>(() => fromDateKey(todayDateKey));

  // 자정이 지나 '오늘'이 바뀌면, 현재 기간을 보고 있던 화면도 새 기간으로 따라간다.
  useEffect(() => {
    setAnchor((current) => (isCurrentPeriod(period, current, today) ? today : current));
  }, [today, period]);

  const days = useMemo(() => getWeekDays(anchor, today), [anchor, today]);
  const monthGrid = useMemo(() => getMonthGrid(anchor, today), [anchor, today]);
  const stat = useMemo(
    () => getPeriodStat(period, routines, completions, anchor, today),
    [period, routines, completions, anchor, today],
  );

  const isCurrent = isCurrentPeriod(period, anchor, today);

  const goToCurrent = useCallback(() => setAnchor(today), [today]);

  /** 한 기간 뒤로(-1) / 앞으로(+1) — 현재 기간보다 앞(미래)으로는 가지 않는다 */
  const shiftPeriod = useCallback(
    (direction: -1 | 1) => {
      setAnchor((current) => {
        if (direction > 0 && isCurrentPeriod(period, current, today)) return current;
        if (period === 'week') return addDays(current, direction * 7);
        if (period === 'month') {
          return new Date(current.getFullYear(), current.getMonth() + direction, 1);
        }
        return new Date(current.getFullYear() + direction, 0, 1);
      });
    },
    [period, today],
  );

  const { translateX, panHandlers } = usePageSwipe({
    onSwipe: shiftPeriod,
    canGoNext: !isCurrent,
  });

  const changePeriod = useCallback(
    (next: StatsPeriod) => {
      // 다른 기간으로 가거나 같은 기간을 다시 누르면, 그 기간의 '현재'부터 본다.
      setAnchor(today);
      setPeriod(next);
    },
    [today],
  );

  const tileWidth = Math.floor(
    (windowWidth - SCREEN_PADDING * 2 - TILE_GAP) / 2,
  );

  return (
    <View style={styles.root}>
    <Animated.View style={[styles.root, { transform: [{ translateX }] }]} {...panHandlers}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
        showsVerticalScrollIndicator={false}
      >

        {routines.length === 0 ? (
          <View style={styles.empty}>
            <Text style={[styles.emptyTitle, { color: colors.label }]}>
              기록할 루틴이 없어요
            </Text>
            <Text style={[styles.emptyBody, { color: colors.secondaryLabel }]}>
              '루틴' 화면에서 루틴을 추가하면 여기에서 기간별 달성률을 볼 수 있어요.
            </Text>
          </View>
        ) : period === 'week' ? (
          <WeekSection
            stat={stat}
            days={days}
            completions={completions}
            isCurrent={isCurrent}
            onGoToCurrent={goToCurrent}
            onEdit={onEdit}
          />
        ) : period === 'month' ? (
          <MonthSection
            stat={stat}
            anchor={anchor}
            monthGrid={monthGrid}
            completions={completions}
            tileWidth={tileWidth}
            isCurrent={isCurrent}
            onGoToCurrent={goToCurrent}
            onEdit={onEdit}
          />
        ) : (
          <YearSection
            stat={stat}
            reference={anchor}
            today={today}
            isCurrent={isCurrent}
            onGoToCurrent={goToCurrent}
            completions={completions}
            onEdit={onEdit}
          />
        )}
      </ScrollView>
    </Animated.View>

      {/* 주간 · 월간 · 연간 — 하단 탭바 바로 위에 고정 (좌우로 넘겨도 움직이지 않는다) */}
      <View
        pointerEvents="box-none"
        style={[styles.segmentDock, { bottom: fabBottom(insets.bottom) }]}
      >
        <View style={[styles.segmentCard, { backgroundColor: colors.background }]}>
          <SegmentedControl
            segments={STATS_PERIODS}
            value={period}
            onChange={changePeriod}
          />
        </View>
      </View>
    </View>
  );
}

/** 과거를 보고 있을 때 헤더에 붙는 '이번 주로 / 이번 달로 / 올해로' */
function BackToCurrentPill({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [
        styles.currentPill,
        { backgroundColor: colors.tintSoft, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Text style={[styles.currentPillText, { color: colors.tint }]}>{label}</Text>
    </Pressable>
  );
}

/** 주간 — 요일 헤더 아래 루틴별 7칸 표 */
function WeekSection({
  stat,
  days,
  completions,
  isCurrent,
  onGoToCurrent,
  onEdit,
}: {
  stat: PeriodStat;
  days: WeekDay[];
  completions: CompletionLog;
  isCurrent: boolean;
  onGoToCurrent: () => void;
  onEdit: (routine: Routine) => void;
}) {
  const { colors } = useTheme();
  const first = days[0];
  const last = days[days.length - 1];
  // 주의 가운데(목요일)가 속한 달을 기준으로 "11월 넷째주"를 만든다 — 달을 넘는 주도 자연스럽다.
  const middle = days[3];
  const ordinal = WEEK_ORDINALS[Math.min(5, Math.ceil(middle.dayOfMonth / 7) - 1)];
  const monthOfWeek = Number(middle.dateKey.slice(5, 7));
  const yearOfWeek = Number(middle.dateKey.slice(0, 4));
  const todayDay = days.find((day) => day.isToday);

  return (
    <View style={styles.section}>
      <View style={styles.weekHeader}>
        <View style={styles.weekHeaderLeft}>
          <View style={styles.eyebrowRow}>
            <Text style={[styles.eyebrow, { color: colors.secondaryLabel }]}>
              {isCurrent ? '이번 주' : '지난 기록'}
            </Text>
            {isCurrent ? null : (
              <BackToCurrentPill label="이번 주로" onPress={onGoToCurrent} />
            )}
          </View>
          <Text style={[styles.weekTitle, { color: colors.label }]}>
            {monthOfWeek}월 {ordinal}주
          </Text>
        </View>
        <View style={styles.weekHeaderRight}>
          <Text style={[styles.weekRange, { color: colors.secondaryLabel }]}>
            {month(first)}.{first.dayOfMonth} — {month(last)}.{last.dayOfMonth}
          </Text>
          <Text style={[styles.weekToday, { color: colors.tertiaryLabel }]}>
            {todayDay
              ? `오늘 · ${todayDay.dayOfMonth}일 ${todayDay.weekdayLabel}`
              : `${yearOfWeek}년`}
          </Text>
        </View>
      </View>

      <View style={styles.weekHead}>
        <View style={{ width: WEEK_TITLE_WIDTH }} />
        {days.map((day) => (
          <View key={day.dateKey} style={styles.weekHeadCell}>
            <View
              style={[
                styles.todayMark,
                { backgroundColor: colors.tint, opacity: day.isToday ? 1 : 0 },
              ]}
            />
            <Text
              style={[
                styles.weekdayLabel,
                {
                  color: day.isToday ? colors.label : colors.tertiaryLabel,
                  fontWeight: day.isToday ? '700' : '500',
                },
              ]}
            >
              {day.weekdayLabel}
            </Text>
            <Text
              style={[
                styles.dayNumber,
                {
                  color: day.isToday ? colors.label : colors.tertiaryLabel,
                  fontWeight: day.isToday ? '700' : '500',
                },
              ]}
            >
              {day.dayOfMonth}
            </Text>
          </View>
        ))}
      </View>

      {stat.routines.map((routineStat, index) => (
        <Pressable
          key={routineStat.routine.id}
          onPress={() => onEdit(routineStat.routine)}
          accessibilityRole="button"
          accessibilityLabel={`${routineStat.routine.title} 주간`}
          accessibilityHint="두 번 탭하면 루틴을 수정합니다."
          style={({ pressed }) => [
            styles.weekRow,
            index > 0 && {
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: colors.separator,
            },
            { opacity: pressed ? 0.6 : 1 },
          ]}
        >
          <Text
            numberOfLines={1}
            style={[styles.weekRoutineTitle, { color: colors.label }]}
          >
            {routineStat.routine.title}
          </Text>
          {days.map((day) => {
            const done = isRoutineDone(completions, day.dateKey, routineStat.routine.id);
            return (
              <View key={day.dateKey} style={styles.weekCell}>
                <View
                  style={[
                    styles.weekCircle,
                    {
                      borderColor: done ? 'transparent' : colors.hairline,
                      backgroundColor: done ? routineStat.color : 'transparent',
                      opacity: !done && day.isFuture ? 0.4 : 1,
                    },
                  ]}
                >
                  {done ? <Text style={styles.weekCheck}>✓</Text> : null}
                </View>
              </View>
            );
          })}
        </Pressable>
      ))}
    </View>
  );
}

/** 월간 — 큰 % 요약 두 칸 + 2열 컴팩트 타일 */
function MonthSection({
  stat,
  anchor,
  monthGrid,
  completions,
  tileWidth,
  isCurrent,
  onGoToCurrent,
  onEdit,
}: {
  stat: PeriodStat;
  anchor: Date;
  monthGrid: ReturnType<typeof getMonthGrid>;
  completions: CompletionLog;
  tileWidth: number;
  isCurrent: boolean;
  onGoToCurrent: () => void;
  onEdit: (routine: Routine) => void;
}) {
  const { colors } = useTheme();
  const percent = Math.round(stat.ratio * 100);
  const monthNumber = anchor.getMonth() + 1;
  const year = anchor.getFullYear();
  const scopeLabel = isCurrent ? '이번 달' : `${monthNumber}월`;

  return (
    <View style={styles.section}>
      <View style={styles.eyebrowRow}>
        <Text style={[styles.eyebrow, { color: colors.secondaryLabel }]}>
          {isCurrent ? '이번 달' : '지난 기록'}
        </Text>
        {isCurrent ? null : <BackToCurrentPill label="이번 달로" onPress={onGoToCurrent} />}
      </View>
      <Text style={[styles.bigTitle, { color: colors.label }]}>
        {year}년 {monthNumber}월
      </Text>

      <View style={styles.summaryRow}>
        <View style={styles.summaryCell}>
          <Text style={[styles.summaryCaption, { color: colors.secondaryLabel }]}>
            {scopeLabel} 습관 달성률
          </Text>
          <Text style={[styles.summaryNumber, { color: colors.label }]}>
            {percent}
            <Text style={[styles.summaryUnit, { color: colors.tertiaryLabel }]}>%</Text>
          </Text>
          <Text style={[styles.summarySub, { color: colors.secondaryLabel }]}>
            총 {stat.totalDenominator}건 중 {stat.totalCompleted}건 완료
          </Text>
        </View>
        <View style={styles.summaryCell}>
          <Text style={[styles.summaryCaption, { color: colors.secondaryLabel }]}>
            {scopeLabel} 목표 달성
          </Text>
          <Text style={[styles.summaryNumber, { color: colors.label }]}>
            {stat.routinesAchieved}
            <Text style={[styles.summaryUnit, { color: colors.tertiaryLabel }]}>개</Text>
          </Text>
          <Text style={[styles.summarySub, { color: colors.secondaryLabel }]}>
            루틴 {stat.routines.length}개 중 {stat.routinesAchieved}개 달성
          </Text>
        </View>
      </View>

      <View style={[styles.tileGrid, { gap: TILE_GAP }]}>
        {stat.routines.map((routineStat) => (
          <StatMonthTile
            key={routineStat.routine.id}
            stat={routineStat}
            monthGrid={monthGrid}
            completions={completions}
            width={tileWidth}
            onEdit={onEdit}
          />
        ))}
      </View>
    </View>
  );
}

/** 연간 — 루틴별 1월~12월 × 1~31일 도트 매트릭스 */
function YearSection({
  stat,
  reference,
  today,
  isCurrent,
  onGoToCurrent,
  completions,
  onEdit,
}: {
  stat: PeriodStat;
  reference: Date;
  today: Date;
  isCurrent: boolean;
  onGoToCurrent: () => void;
  completions: CompletionLog;
  onEdit: (routine: Routine) => void;
}) {
  const { colors } = useTheme();
  const percent = Math.round(stat.ratio * 100);
  const year = reference.getFullYear();

  return (
    <View style={styles.section}>
      <View style={styles.eyebrowRow}>
        <Text style={[styles.eyebrow, { color: colors.secondaryLabel }]}>
          {isCurrent ? '올해' : '지난 기록'}
        </Text>
        {isCurrent ? null : <BackToCurrentPill label="올해로" onPress={onGoToCurrent} />}
      </View>
      <View style={styles.yearHead}>
        <Text style={[styles.yearTitle, { color: colors.label }]}>{year}</Text>
      </View>
      <View style={styles.yearSummary}>
        <Text style={[styles.yearSummaryText, { color: colors.secondaryLabel }]}>
          {isCurrent ? `올해 ${stat.totalCompleted}일 완료` : `${year}년 ${stat.totalCompleted}일 완료`}
        </Text>
        <Text style={[styles.yearSummaryText, { color: colors.secondaryLabel }]}>
          루틴 {stat.routines.length}개 · 평균 {percent}%
        </Text>
      </View>

      <View>
        {stat.routines.map((routineStat, index) => (
          <YearRoutineRow
            key={routineStat.routine.id}
            stat={routineStat}
            completions={completions}
            reference={reference}
            today={today}
            isFirst={index === 0}
            onEdit={onEdit}
          />
        ))}
      </View>
    </View>
  );
}

/** `2026-11-23` → `11` */
function month(day: WeekDay): number {
  return Number(day.dateKey.slice(5, 7));
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  segmentDock: {
    position: 'absolute',
    left: SCREEN_PADDING,
    right: SCREEN_PADDING,
  },
  segmentCard: {
    borderRadius: 999,
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  content: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 8,
    gap: 18,
  },
  section: {
    gap: 16,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 24,
    marginTop: 2,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '600',
  },
  currentPill: {
    paddingHorizontal: 9,
    height: 22,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currentPillText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  weekHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 2,
  },
  weekHeaderLeft: {
    flex: 1,
    gap: 2,
  },
  weekTitle: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -1,
  },
  weekHeaderRight: {
    alignItems: 'flex-end',
    gap: 1,
    paddingBottom: 2,
  },
  weekRange: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  weekToday: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  weekHead: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingBottom: 6,
  },
  weekHeadCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  todayMark: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginBottom: 1,
  },
  weekdayLabel: {
    fontSize: 11,
  },
  dayNumber: {
    fontSize: 10,
    fontVariant: ['tabular-nums'],
  },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
  },
  weekRoutineTitle: {
    width: WEEK_TITLE_WIDTH,
    fontSize: 13.5,
    fontWeight: '600',
    letterSpacing: -0.35,
  },
  weekCell: {
    flex: 1,
    alignItems: 'center',
  },
  weekCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekCheck: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    lineHeight: 24,
    textAlign: 'center',
  },
  bigTitle: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -1.2,
    marginTop: 2,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 12,
  },
  summaryCell: {
    flex: 1,
    gap: 2,
  },
  summaryCaption: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  summaryNumber: {
    fontSize: 46,
    fontWeight: '800',
    letterSpacing: -2.5,
    lineHeight: 52,
    fontVariant: ['tabular-nums'],
  },
  summaryUnit: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  summarySub: {
    fontSize: 11,
    fontWeight: '500',
  },
  tileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignContent: 'flex-start',
  },
  yearHead: {
    alignItems: 'center',
    marginTop: 2,
  },
  yearTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  yearSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  yearSummaryText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  empty: {
    paddingVertical: 60,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  emptyBody: {
    fontSize: 13.5,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 20,
  },
});

import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { GlassSurface } from '../components/Glass';
import { ProgressBar } from '../components/ProgressBar';
import { SegmentedControl } from '../components/SegmentedControl';
import { StatMonthTile } from '../components/StatMonthTile';
import { StatRoutineRow } from '../components/StatRoutineRow';
import type { CompletionLog, Routine } from '../models/types';
import { SCREEN_PADDING, useTheme } from '../theme';
import { fromDateKey } from '../utils/date';
import {
  STATS_PERIODS,
  describePeriodStat,
  getMonthGrid,
  getPeriodStat,
  getYearGrass,
  type StatsPeriod,
} from '../utils/periods';
import { getWeekDays } from '../utils/week';

interface StatsScreenProps {
  routines: Routine[];
  completions: CompletionLog;
  /** 오늘의 `YYYY-MM-DD` */
  todayDateKey: string;
  bottomPadding: number;
  onEdit: (routine: Routine) => void;
}

/** 월간 2열 타일 사이 간격 */
const TILE_GAP = 8;

/**
 * 달성률 화면 — 주간 / 월간 / 연간.
 *
 * 위에서 기간을 고르면 아래 내용이 그 기간 기준으로 바뀐다.
 *  - 주간: 루틴별 월~일 도트를 한 카드에 이어 붙인 목록
 *  - 월간: **2열 정사각 타일 그리드** — 타일이 화면 반폭을 꽉 채우므로
 *          7열 달력이 카드 안에 꽉 차고, 오른쪽 여백이 사라진다
 *  - 연간: 루틴별 52~53주 잔디
 *
 * 완료한 날은 그 루틴 이모지의 포인트 컬러로 칠해진다.
 */
export function StatsScreen({
  routines,
  completions,
  todayDateKey,
  bottomPadding,
  onEdit,
}: StatsScreenProps) {
  const { colors } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const [period, setPeriod] = useState<StatsPeriod>('week');

  const today = useMemo(() => fromDateKey(todayDateKey), [todayDateKey]);
  const days = useMemo(() => getWeekDays(today), [today]);
  const monthGrid = useMemo(() => getMonthGrid(today), [today]);
  const yearWeeks = useMemo(() => getYearGrass(today), [today]);
  const stat = useMemo(
    () => getPeriodStat(period, routines, completions, today),
    [period, routines, completions, today],
  );

  const percent = Math.round(stat.ratio * 100);
  const tileWidth = Math.floor(
    (windowWidth - SCREEN_PADDING * 2 - TILE_GAP) / 2,
  );

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={[styles.eyebrow, { color: colors.secondaryLabel }]}>
          {stat.range.label}
        </Text>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: colors.label }]}>달성률</Text>
          <Text style={[styles.titleAside, { color: colors.secondaryLabel }]}>
            루틴 {routines.length}개
          </Text>
        </View>
      </View>

      <SegmentedControl
        segments={STATS_PERIODS}
        value={period}
        onChange={(next) => setPeriod(next)}
      />

      <GlassSurface tint contentStyle={styles.summary}>
        <View style={styles.summaryTop}>
          <Text style={[styles.summaryCaption, { color: colors.secondaryLabel }]}>
            {period === 'week' ? '이번 주 달성' : period === 'month' ? '이번 달 달성' : '올해 달성'}
          </Text>
          <Text style={[styles.summaryPercent, { color: colors.label }]}>{percent}%</Text>
        </View>
        <View style={styles.summaryCountRow}>
          <Text style={[styles.summaryNumber, { color: colors.label }]}>
            {stat.totalCompleted}
          </Text>
          <Text style={[styles.summaryTotal, { color: colors.secondaryLabel }]}>
            {' '}
            / {stat.totalDenominator}
            {stat.unit} 목표
          </Text>
        </View>
        <ProgressBar
          ratio={stat.ratio}
          color={colors.tint}
          gradient={colors.tintGradient}
          trackColor={colors.track}
          borderColor={colors.hairline}
          height={7}
        />
        <Text style={[styles.summaryDetail, { color: colors.secondaryLabel }]}>
          {describePeriodStat(stat)}
        </Text>
      </GlassSurface>

      {routines.length === 0 ? (
        <GlassSurface contentStyle={styles.emptyCard}>
          <Text style={[styles.emptyTitle, { color: colors.label }]}>
            기록할 루틴이 없어요
          </Text>
          <Text style={[styles.emptyBody, { color: colors.secondaryLabel }]}>
            '오늘' 화면에서 루틴을 추가하면 여기에서 기간별 달성률을 볼 수 있어요.
          </Text>
        </GlassSurface>
      ) : period === 'month' ? (
        <View style={[styles.tileGrid, { gap: TILE_GAP }]}>
          {stat.routines.map((routineStat) => (
            <StatMonthTile
              key={routineStat.routine.id}
              stat={routineStat}
              monthGrid={monthGrid}
              completions={completions}
              width={tileWidth}
              onEdit={() => onEdit(routineStat.routine)}
            />
          ))}
        </View>
      ) : (
        <GlassSurface contentStyle={styles.list}>
          {stat.routines.map((routineStat, index) => (
            <StatRoutineRow
              key={routineStat.routine.id}
              stat={routineStat}
              period={period}
              days={days}
              yearWeeks={yearWeeks}
              completions={completions}
              isFirst={index === 0}
              onEdit={() => onEdit(routineStat.routine)}
            />
          ))}
        </GlassSurface>
      )}

      <Text style={[styles.hint, { color: colors.tertiaryLabel }]}>
        {period === 'week'
          ? '주간은 월~일 기준이에요. 주간 목표를 채우면 100%가 돼요.'
          : period === 'month'
            ? '월간은 루틴마다 한 달 사각 타일을 채워요. 타일을 누르면 루틴을 수정할 수 있어요.'
            : `올해 1월 1일부터 오늘까지, 날짜 한 칸이 하루예요. (${stat.range.elapsedDays}일 지남)`}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 2,
    gap: 9,
  },
  header: {
    gap: 0,
    paddingHorizontal: 2,
    paddingTop: 2,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '600',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 27,
    fontWeight: '800',
    letterSpacing: -1,
  },
  titleAside: {
    fontSize: 12,
    fontWeight: '600',
  },
  summary: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 4,
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryCaption: {
    fontSize: 12,
    fontWeight: '700',
  },
  summaryPercent: {
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  summaryCountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  summaryNumber: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  summaryTotal: {
    fontSize: 13,
    fontWeight: '600',
  },
  summaryDetail: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  list: {
    paddingVertical: 2,
  },
  tileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignContent: 'flex-start',
  },
  emptyCard: {
    padding: 16,
    gap: 6,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptyBody: {
    fontSize: 12.5,
    fontWeight: '500',
    lineHeight: 18,
  },
  hint: {
    fontSize: 11.5,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 16,
  },
});

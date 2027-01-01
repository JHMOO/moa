import { GlassSurface } from '../components/GlassSurface';
import { ScreenHeader, eyebrowTextStyle } from '../components/ScreenHeader';
import {
  memo,
  startTransition,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';

type ScrollViewInstance = React.ComponentRef<typeof ScrollView>;

import { BarChart, type BarDatum } from '../components/BarChart';
import { CountUp } from '../components/CountUp';
import { FadeIn } from '../components/FadeIn';
import { RingProgress } from '../components/RingProgress';
import { SegmentedControl } from '../components/SegmentedControl';
import { YearRoutineRow } from '../components/StatRoutineRow';
import { useDoneIntensity, useTargetFailed } from '../components/DoneIntensity';
import { emojiFont } from '../constants/emojiFont';
import { readableInk, withAlpha } from '../constants/emojiPalette';
import { formatStreak, getRoutineStreakCached } from '../utils/streak';
import { usePagerSwipe } from '../hooks/usePageSwipe';
import type { CompletionLog, ISODateKey, Routine } from '../models/types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HAIRLINE, SCREEN_PADDING, useTheme } from '../theme';
import {
  WEEKDAY_LABELS,
  addDays,
  formatWeekRange,
  fromDateKey,
  startOfWeek,
  toDateKey,
} from '../utils/date';
import {
  STATS_PERIODS,
  buildRoutineStartKeys,
  getMonthGrid,
  getPeriodStat,
  isRoutineDone,
  type MonthCell,
  type PeriodStat,
  type RoutinePeriodStat,
  type StatsPeriod,
} from '../utils/periods';
import { getDayProgress, getWeekDays, type WeekDay } from '../utils/week';
import { isRestDay } from '../utils/targets';
import {
  dayRatios,
  maxStreakAcross,
  quarterSummaries,
  yearMonthBuckets,
  type StreakSummary,
} from '../utils/stats';

interface StatsScreenProps {
  routines: Routine[];
  completions: CompletionLog;
  /** 오늘의 `YYYY-MM-DD` */
  todayDateKey: string;
  bottomPadding: number;
  onEdit: (routine: Routine) => void;
}

/** 지금 보고 있는 기간이 '현재'(이번 주·이번 달·올해)인지 */
function isCurrentPeriod(period: StatsPeriod, reference: Date, today: Date): boolean {
  if (period === 'week') {
    return toDateKey(startOfWeek(reference)) === toDateKey(startOfWeek(today));
  }
  if (period === 'month') {
    return (
      reference.getFullYear() === today.getFullYear() && reference.getMonth() === today.getMonth()
    );
  }
  return reference.getFullYear() === today.getFullYear();
}

/**
 * 달성률 화면 — Apple HIG 플랫 스타일의 주간 / 월간 / 연간.
 *
 * 위쪽 큰 제목(`달성률`) 바로 아래 `주간 | 월간 | 연간` 세그먼트로 기간을 고르고,
 * 화면을 좌우로 밀면 이전 주 · 이전 달 · 이전 해로 거슬러 올라간다 (미래로는 가지 않는다).
 * 과거를 보고 있을 때는 머리글에 '이번 주로 / 이번 달로 / 올해로' 버튼이 떠서 한 번에 돌아온다.
 * 같은 기간 세그먼트를 한 번 더 누르면 그 자리에서 현재로 돌아온다.
 *
 * 모든 숫자는 기존 기간 집계(utils/periods) · 스트릭(utils/streak) · 하루 집계(utils/week)를
 * 그대로 재사용한다 (utils/stats 의 파생 계산 포함).
 */
export function StatsScreen({
  routines,
  completions,
  todayDateKey,
  bottomPadding,
}: StatsScreenProps) {
  const { colors } = useTheme();
  const [period, setPeriod] = useState<StatsPeriod>('week');
  /**
   * 넘기기용 앞·뒤 기간 미리보기는 첫 화면이 뜬 뒤 한 박자 늦게 그린다.
   * (탭을 처음 열 때 지금 기간 하나만 그려 빨리 보이게)
   */
  const [previewsReady, setPreviewsReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => startTransition(() => setPreviewsReady(true)), 400);
    return () => clearTimeout(timer);
  }, []);

  const today = useMemo(() => fromDateKey(todayDateKey), [todayDateKey]);
  /** 지금 보고 있는 주·달·해를 가리키는 기준 날짜 */
  const [anchor, setAnchor] = useState<Date>(() => fromDateKey(todayDateKey));

  // 자정이 지나 '오늘'이 바뀌면, 현재 기간을 보고 있던 화면도 새 기간으로 따라간다.
  const previousTodayRef = useRef(today);
  useEffect(() => {
    const previousToday = previousTodayRef.current;
    previousTodayRef.current = today;
    setAnchor((current) => (isCurrentPeriod(period, current, previousToday) ? today : current));
  }, [today, period]);

  const isCurrent = isCurrentPeriod(period, anchor, today);

  const goToCurrent = useCallback(() => setAnchor(today), [today]);

  /** 한 기간 뒤로(-1) / 앞으로(+1) — 현재 기간보다 앞(미래)으로는 가지 않는다 */
  const shiftPeriod = useCallback(
    (direction: -1 | 1) => {
      setAnchor((current) => {
        if (direction > 0 && isCurrentPeriod(period, current, today)) return current;
        return shiftAnchor(period, current, direction);
      });
    },
    [period, today],
  );

  const { translateX, panHandlers, settle, pageWidth } = usePagerSwipe({
    onSwipe: shiftPeriod,
    canGoNext: !isCurrent,
  });

  // 기간이 바뀌면(새 '지금' 화면이 가운데에 그려진 직후) 띠를 가운데로 되돌린다.
  const anchorTime = anchor.getTime();
  useLayoutEffect(() => {
    settle();
  }, [anchorTime, period, settle]);

  const prevAnchor = useMemo(() => shiftAnchor(period, anchor, -1), [period, anchor]);
  const nextAnchor = useMemo(
    () => (isCurrent ? null : shiftAnchor(period, anchor, 1)),
    [period, anchor, isCurrent],
  );

  /** 양옆 미리보기를 지금 화면과 같은 스크롤 높이로 맞춘다 */
  const scrollOffsetRef = useRef(0);
  const [previewOffset, setPreviewOffset] = useState(0);
  const syncPreviewOffset = () => setPreviewOffset(Math.max(0, scrollOffsetRef.current));

  const changePeriod = useCallback(
    (next: StatsPeriod) => {
      // 다른 기간으로 가거나 같은 기간을 다시 누르면, 그 기간의 '현재'부터 본다.
      setAnchor(today);
      setPeriod(next);
    },
    [today],
  );

  /** 루틴별 시작 날 — 로그가 바뀔 때 한 번만 계산해 모든 기간 집계에서 재사용한다 */
  const startKeys = useMemo(
    () => buildRoutineStartKeys(routines, completions),
    [routines, completions],
  );

  /**
   * 기간 집계는 무겁다 (완료 기록 전체를 훑는다). 한 화면에 본문·양옆 미리보기로
   * 같은 기간을 여러 번 그리므로, 기록·루틴·기간이 그대로면 기준 날짜별로 한 번만 계산한다.
   */
  const statCache = useMemo(
    () => new Map<number, PeriodStat>(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [period, routines, completions, today, startKeys],
  );
  const statFor = (reference: Date): PeriodStat => {
    const key = reference.getTime();
    let stat = statCache.get(key);
    if (!stat) {
      stat = getPeriodStat(period, routines, completions, reference, today, startKeys);
      statCache.set(key, stat);
    }
    return stat;
  };

  /** 루틴 중 가장 긴 연속 기록 — 주간 요약·월간 스트립에 공통 */
  const streak = useMemo<StreakSummary>(
    () => maxStreakAcross(routines, completions, today),
    [routines, completions, today],
  );

  /** 오늘 완료 — 오늘 이미 시작한 루틴만 센다 */
  const todayProgress = useMemo(() => {
    const active = routines.filter((routine) => {
      const start = startKeys.get(routine.id) ?? '';
      return start === '' || start <= todayDateKey;
    });
    return getDayProgress(active, completions, todayDateKey);
  }, [routines, completions, todayDateKey, startKeys]);

  const summary: StatsSummary = {
    streak,
    todayCompleted: todayProgress.completed,
    todayTotal: todayProgress.total,
  };

  const empty = routines.length === 0;

  /** 달성 카드 공유 — 지금 보고 있는 기간 화면을 이미지로 찍어 공유 시트를 연다 */
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [capturing, setCapturing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const shareCard = useCallback(async () => {
    if (sharing) return;
    setSharing(true);
    setCapturing(true);
    try {
      // 공유 이미지에만 제목 줄을 넣는다 — 한 프레임 그린 뒤 찍는다.
      await new Promise((resolve) => setTimeout(resolve, 120));
      const uri = await captureRef(scrollRef as Parameters<typeof captureRef>[0], {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
        snapshotContentContainer: true,
      });
      setCapturing(false);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          UTI: 'public.png',
          dialogTitle: '달성 카드 공유',
        });
      }
    } catch {
      // 공유를 취소하거나 찍지 못해도 화면은 그대로 둔다.
    } finally {
      setCapturing(false);
      setSharing(false);
    }
  }, [sharing]);

  const renderHeader = (reference: Date, interactive: boolean) => (
    <StatsHeader
      period={period}
      reference={reference}
      today={today}
      isCurrent={interactive && isCurrentPeriod(period, reference, today)}
      showBack={interactive && !isCurrentPeriod(period, reference, today)}
      onGoToCurrent={goToCurrent}
      onShare={interactive ? shareCard : undefined}
      sharing={sharing}
    />
  );

  /** 한 기간 화면의 본문 (넘겨지는 부분) */
  const renderBody = (reference: Date) => {
    const stat = statFor(reference);
    if (period === 'week') {
      return (
        <WeekBody
          stat={stat}
          reference={reference}
          today={today}
          routines={routines}
          completions={completions}
          startKeys={startKeys}
          summary={summary}
        />
      );
    }
    if (period === 'month') {
      return (
        <MonthBody
          stat={stat}
          reference={reference}
          today={today}
          routines={routines}
          completions={completions}
          startKeys={startKeys}
          summary={summary}
        />
      );
    }
    return (
      <YearBody
        stat={stat}
        reference={reference}
        today={today}
        routines={routines}
        completions={completions}
        startKeys={startKeys}
      />
    );
  };

  const renderPreview = (reference: Date | null) => (
    <View pointerEvents="none" style={[styles.previewPage, { width: pageWidth }]}>
      {reference && !empty && previewsReady ? (
        <View style={[styles.content, { marginTop: -previewOffset }]}>{renderBody(reference)}</View>
      ) : null}
    </View>
  );

  return (
    <View style={styles.root} {...panHandlers}>
      {/* 큰 제목 · 기간 세그먼트는 고정 — 넘기면 글자만 바뀐다 */}
      {empty ? null : (
        <View style={styles.fixedHeader}>
          {renderHeader(anchor, true)}
          <View style={styles.segmentBar}>
            <SegmentedControl
              segments={STATS_PERIODS}
              value={period}
              onChange={changePeriod}
              large
            />
          </View>
        </View>
      )}

      <View style={styles.pager}>
        <Animated.View
          style={[
            styles.pagerStrip,
            {
              width: pageWidth * 3,
              left: -pageWidth,
              transform: [{ translateX }],
            },
          ]}
        >
          {renderPreview(prevAnchor)}
          <View style={{ width: pageWidth }}>
            <ScrollView
              ref={scrollRef}
              onScroll={(event) => {
                scrollOffsetRef.current = event.nativeEvent.contentOffset.y;
              }}
              onScrollEndDrag={syncPreviewOffset}
              onMomentumScrollEnd={syncPreviewOffset}
              scrollEventThrottle={16}
              contentContainerStyle={[
                styles.content,
                capturing
                  ? { paddingBottom: 28, backgroundColor: colors.background }
                  : { paddingBottom: bottomPadding },
              ]}
              showsVerticalScrollIndicator={false}
            >
              {empty ? (
                <View style={styles.empty}>
                  <Text style={[styles.emptyTitle, { color: colors.label }]}>
                    기록할 루틴이 없어요
                  </Text>
                  <Text style={[styles.emptyBody, { color: colors.secondaryLabel }]}>
                    '루틴' 화면에서 루틴을 추가하면 여기에서 기간별 달성률을 볼 수 있어요.
                  </Text>
                </View>
              ) : (
                <>
                  {capturing ? renderHeader(anchor, false) : null}
                  {renderBody(anchor)}
                  {capturing ? (
                    <Text style={[styles.shareBrand, { color: colors.tertiaryLabel }]}>
                      모아 · 매일의 루틴
                    </Text>
                  ) : null}
                </>
              )}
            </ScrollView>
          </View>
          {renderPreview(nextAnchor)}
        </Animated.View>
      </View>
    </View>
  );
}

/** `4641` → `4,641` (천 단위 쉼표) */
function groupDigits(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** 기준 날짜를 한 기간(주·달·해) 앞뒤로 옮긴다 */
function shiftAnchor(period: StatsPeriod, current: Date, direction: -1 | 1): Date {
  if (period === 'week') return addDays(current, direction * 7);
  if (period === 'month') return new Date(current.getFullYear(), current.getMonth() + direction, 1);
  return new Date(current.getFullYear() + direction, 0, 1);
}

/** 주간·월간 요약이 함께 쓰는 값 */
interface StatsSummary {
  streak: StreakSummary;
  todayCompleted: number;
  todayTotal: number;
}

/** 큰 제목(`달성률`) + 날짜 머리글 + 공유 버튼 (넘겨도 고정) */
function StatsHeader({
  period,
  reference,
  today,
  isCurrent,
  showBack,
  onGoToCurrent,
  onShare,
  sharing = false,
}: {
  period: StatsPeriod;
  reference: Date;
  today: Date;
  isCurrent: boolean;
  showBack: boolean;
  onGoToCurrent: () => void;
  onShare?: () => void;
  sharing?: boolean;
}) {
  const { colors } = useTheme();
  const eyebrow = useMemo(() => {
    if (period === 'month') return `${reference.getFullYear()}년 ${reference.getMonth() + 1}월`;
    if (period === 'year') return `${reference.getFullYear()}년`;
    const start = startOfWeek(reference);
    const prefix = start.getFullYear() !== today.getFullYear() ? `${start.getFullYear()}년 ` : '';
    return `${prefix}${formatWeekRange(reference)}`;
  }, [period, reference, today]);

  const backLabel = period === 'week' ? '이번 주로' : period === 'month' ? '이번 달로' : '올해로';

  return (
    <ScreenHeader
      title="달성률"
      eyebrow={
        <>
          <Text style={[eyebrowTextStyle, { color: colors.secondaryLabel }]}>{eyebrow}</Text>
          {showBack && !isCurrent ? (
            <Pressable
              onPress={onGoToCurrent}
              accessibilityRole="button"
              accessibilityLabel={backLabel}
              hitSlop={8}
              style={({ pressed }) => [
                styles.currentPill,
                { backgroundColor: colors.tintSoft, opacity: pressed ? 0.6 : 1 },
              ]}
            >
              <Text style={[styles.currentPillText, { color: colors.tint }]}>{backLabel}</Text>
            </Pressable>
          ) : null}
        </>
      }
      right={
        <>
          {onShare ? (
            <Pressable
              onPress={onShare}
              disabled={sharing}
              accessibilityRole="button"
              accessibilityLabel="달성 카드 공유"
              hitSlop={8}
              style={({ pressed }) => ({
                opacity: sharing ? 0.5 : 1,
                transform: [{ scale: pressed ? 0.92 : 1 }],
              })}
            >
              <GlassSurface interactive style={styles.shareButton}>
                <Ionicons name="share-outline" size={21} color={colors.label} />
              </GlassSurface>
            </Pressable>
          ) : null}
        </>
      }
    />
  );
}

/* ───────────────────────────── 주간 ───────────────────────────── */

/** 주간 — 원형 링 요약 + 요일별 막대 + 루틴별 기록(월~일 체크) */
function WeekBody({
  stat,
  reference,
  today,
  routines,
  completions,
  startKeys,
  summary,
}: {
  stat: PeriodStat;
  reference: Date;
  today: Date;
  routines: Routine[];
  completions: CompletionLog;
  startKeys: ReadonlyMap<string, ISODateKey | ''>;
  summary: StatsSummary;
}) {
  const { colors } = useTheme();
  const intensity = useDoneIntensity();
  const isFailed = useTargetFailed();
  const days = useMemo(() => getWeekDays(reference, today), [reference, today]);
  const ratios = useMemo(
    () => dayRatios(completions, routines, days, startKeys),
    [completions, routines, days, startKeys],
  );
  const percent = Math.round(stat.ratio * 100);
  const cardBg = { backgroundColor: colors.surface };

  return (
    <View style={styles.section}>
      {/* 요약 — 큰 숫자 + 루틴 탭과 같은 '물 차오르는' 요일 동그라미 + 3칸 지표 */}
      <View style={[styles.card, cardBg, styles.weekSummary]}>
        <View style={styles.heroText}>
          <Text style={[styles.heroCaption, { color: colors.secondaryLabel }]}>습관 달성률</Text>
          <Text style={[styles.heroValue, { color: colors.label }]}>
            <CountUp value={percent} />
            <Text style={[styles.heroUnit, { color: colors.secondaryLabel }]}>%</Text>
          </Text>
          <Text style={[styles.heroSub, { color: colors.secondaryLabel }]}>
            {stat.totalDenominator}건 중 {stat.totalCompleted}건 완료
          </Text>
        </View>
        <View style={styles.bubbleRow}>
          {days.map((day, index) => (
            <StatDayBubble key={day.dateKey} day={day} ratio={ratios[index]} />
          ))}
        </View>
        <View style={[styles.metricRow, { borderTopColor: colors.separator }]}>
          <Metric label="최고 연속" value={`${summary.streak.count}${summary.streak.unit}`} />
          <Metric
            label="목표 달성"
            value={`${stat.routinesAchieved}/${stat.routines.length}`}
            divider
          />
          <Metric
            label="오늘 완료"
            value={`${summary.todayCompleted}/${summary.todayTotal}`}
            divider
          />
        </View>
      </View>

      {/* 루틴별 기록 — 루틴 카드처럼 이모지·이름·연속 기록, 오른쪽에 7일 점 */}
      <View style={styles.recordBlock}>
        <View style={styles.recordHead}>
          <Text style={[styles.blockTitle, { color: colors.label }]}>루틴별 기록</Text>
          <View style={styles.dotHead}>
            {days.map((day) => (
              <Text
                key={day.dateKey}
                style={[
                  styles.dotHeadLabel,
                  {
                    color: day.isToday ? colors.tint : colors.secondaryLabel,
                    fontWeight: day.isToday ? '700' : '600',
                  },
                ]}
              >
                {day.weekdayLabel}
              </Text>
            ))}
          </View>
        </View>
        <View style={[styles.card, cardBg, styles.listCard]}>
          {stat.routines.map((routineStat, index) => (
            <WeekRecordRow
              key={routineStat.routine.id}
              stat={routineStat}
              days={days}
              today={today}
              completions={completions}
              intensity={intensity}
              isFailed={isFailed}
              first={index === 0}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

/** 루틴 탭의 이번 주 띠와 같은 모양 — 그날 달성률만큼 물이 찬 동그라미 (누를 수 없음) */
function StatDayBubble({ day, ratio }: { day: WeekDay; ratio: number }) {
  const { colors, isDark } = useTheme();
  const clamped = Math.max(0, Math.min(1, ratio));
  const full = clamped >= 1;
  return (
    <View
      style={styles.bubbleCell}
      accessibilityLabel={`${day.weekdayLabel} ${day.dayOfMonth}일, ${Math.round(clamped * 100)}% 달성`}
    >
      <Text
        style={[
          styles.bubbleLabel,
          {
            color: day.isToday
              ? colors.tint
              : day.isFuture
                ? colors.tertiaryLabel
                : colors.secondaryLabel,
            fontWeight: day.isToday ? '700' : '600',
          },
        ]}
      >
        {day.isToday ? '오늘' : day.weekdayLabel}
      </Text>
      <View style={[styles.bubbleRing, { borderColor: day.isToday ? colors.tint : 'transparent' }]}>
        <View style={[styles.bubble, { backgroundColor: colors.fill }]}>
          {day.isFuture ? null : (
            <View
              style={[
                styles.bubbleWater,
                {
                  height: Math.round(BUBBLE * clamped),
                  backgroundColor: full ? colors.tint : withAlpha(colors.tint, isDark ? 0.38 : 0.3),
                },
              ]}
            />
          )}
          <Text
            style={[
              styles.bubbleNumber,
              {
                color: full ? '#FFFFFF' : day.isFuture ? colors.tertiaryLabel : colors.label,
              },
            ]}
          >
            {day.dayOfMonth}
          </Text>
        </View>
      </View>
    </View>
  );
}

/** 요약 아래 3칸 지표 — 작은 회색 라벨 위, 큰 숫자 아래 */
function Metric({ label, value, divider }: { label: string; value: string; divider?: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.metric,
        divider && { borderLeftWidth: HAIRLINE, borderLeftColor: colors.separator },
      ]}
    >
      <Text style={[styles.metricLabel, { color: colors.secondaryLabel }]}>{label}</Text>
      <Text style={[styles.metricValue, { color: colors.label }]}>{value}</Text>
    </View>
  );
}

const WeekRecordRow = memo(function WeekRecordRow({
  stat,
  days,
  today,
  completions,
  intensity,
  isFailed,
  first,
}: {
  stat: RoutinePeriodStat;
  days: WeekDay[];
  today: Date;
  completions: CompletionLog;
  intensity: (routineId: string, dateKey: string) => number;
  isFailed: (routineId: string, dateKey: string) => boolean;
  first: boolean;
}) {
  const { colors, isDark } = useTheme();
  const streak = formatStreak(getRoutineStreakCached(stat.routine, completions, today));
  return (
    <View
      accessibilityLabel={`${stat.routine.title} 주간 기록 ${stat.count}/${stat.denominator}`}
      style={[
        styles.weekRecordRow,
        !first && { borderTopWidth: HAIRLINE, borderTopColor: colors.separator },
      ]}
    >
      <View
        style={[
          styles.recordEmoji,
          { backgroundColor: withAlpha(stat.color, isDark ? 0.2 : 0.16) },
        ]}
      >
        <Text style={[styles.recordEmojiText, emojiFont()]}>{stat.routine.emoji}</Text>
      </View>
      <View style={styles.recordText}>
        <Text numberOfLines={1} style={[styles.weekRecordTitle, { color: colors.label }]}>
          {stat.routine.title}
        </Text>
        <Text numberOfLines={1} style={[styles.recordMeta, { color: colors.secondaryLabel }]}>
          {stat.count}/{stat.denominator}
          {streak ? `  ·  ${streak}` : ''}
        </Text>
      </View>
      <View style={styles.dotRow}>
        {days.map((day) => {
          const done = isRoutineDone(completions, day.dateKey, stat.routine.id);
          const failed = !done && isFailed(stat.routine.id, day.dateKey);
          const resting = !done && isRestDay(stat.routine, day.dateKey);
          const dim =
            day.isFuture || resting || (stat.startKey !== '' && day.dateKey < stat.startKey);
          return (
            <View key={day.dateKey} style={styles.dotCell}>
              <View
                style={[
                  styles.weekDot,
                  done
                    ? {
                        backgroundColor: stat.color,
                        opacity: 0.45 + 0.55 * intensity(stat.routine.id, day.dateKey),
                      }
                    : {
                        backgroundColor: failed ? withAlpha(colors.danger, 0.35) : colors.fill,
                        opacity: dim ? 0.45 : 1,
                      },
                  day.isToday && !done && { borderWidth: 1.5, borderColor: colors.tint },
                ]}
              />
            </View>
          );
        })}
      </View>
    </View>
  );
});

/* ───────────────────────────── 월간 ───────────────────────────── */

/** 월간 — 전체 원형 캘린더(물 차오름) + 3단 요약 스트립 + 루틴별 목록 */
function MonthBody({
  stat,
  reference,
  today,
  routines,
  completions,
  startKeys,
  summary,
}: {
  stat: PeriodStat;
  reference: Date;
  today: Date;
  routines: Routine[];
  completions: CompletionLog;
  startKeys: ReadonlyMap<string, ISODateKey | ''>;
  summary: StatsSummary;
}) {
  const { colors } = useTheme();
  const monthGrid = useMemo(() => getMonthGrid(reference, today), [reference, today]);
  const days = useMemo(
    () => monthGrid.filter((cell): cell is MonthCell => cell !== null),
    [monthGrid],
  );
  const ratioMap = useMemo(() => {
    const list = dayRatios(completions, routines, days, startKeys);
    const map = new Map<string, number>();
    days.forEach((day, index) => map.set(day.dateKey, list[index]));
    return map;
  }, [completions, routines, days, startKeys]);
  const weeks = useMemo(() => {
    const rows: Array<Array<MonthCell | null>> = [];
    for (let index = 0; index < monthGrid.length; index += 7) {
      rows.push(monthGrid.slice(index, index + 7));
    }
    return rows;
  }, [monthGrid]);
  const percent = Math.round(stat.ratio * 100);
  const cardBg = { backgroundColor: colors.surface };

  return (
    <View style={styles.section}>
      {/* 전체 달성률 + 한 달 달력 — 각 날짜 원 안에 그날 달성률만큼 물이 찬다 */}
      <View style={[styles.card, cardBg, styles.calendarCard]}>
        <View style={styles.calendarHead}>
          <Text style={[styles.cardTitle, { color: colors.label }]}>전체 달성률</Text>
          <View style={styles.calendarHeadRight}>
            <Text style={[styles.calendarPercent, { color: colors.label }]}>
              <CountUp value={percent} />%
            </Text>
            <Text style={[styles.calendarCount, { color: colors.secondaryLabel }]}>
              {stat.totalCompleted} / {stat.totalDenominator}건
            </Text>
          </View>
        </View>
        <View style={styles.calendarWeekdays}>
          {WEEKDAY_LABELS.map((label) => (
            <Text key={label} style={[styles.calendarWeekday, { color: colors.secondaryLabel }]}>
              {label}
            </Text>
          ))}
        </View>
        <View style={styles.calendarRows}>
          {weeks.map((week, weekIndex) => (
            <View key={weekIndex} style={styles.calendarRow}>
              {week.map((cell, cellIndex) =>
                cell ? (
                  <View key={cell.dateKey} style={styles.calendarCell}>
                    <MonthDay
                      day={cell.day}
                      ratio={ratioMap.get(cell.dateKey) ?? 0}
                      isToday={cell.isToday}
                      isFuture={cell.isFuture}
                    />
                  </View>
                ) : (
                  <View key={`blank-${weekIndex}-${cellIndex}`} style={styles.calendarCell} />
                ),
              )}
            </View>
          ))}
        </View>
      </View>

      {/* 3단 요약 스트립 */}
      <View style={[styles.card, cardBg, styles.statStrip]}>
        <StripCell
          first
          label="연속 기록"
          value={`${summary.streak.count}${summary.streak.unit}`}
        />
        <StripCell label="목표 달성" value={`${stat.routinesAchieved} / ${stat.routines.length}`} />
        <StripCell label="오늘 완료" value={`${summary.todayCompleted} / ${summary.todayTotal}`} />
      </View>

      {/* 루틴별 Inset Grouped 목록 — 작은 진행 링 + 이름 + N / M일 · % */}
      <View style={[styles.card, cardBg, styles.listCard]}>
        {stat.routines.map((routineStat, index) => {
          const routinePercent = Math.round(routineStat.ratio * 100);
          return (
            <View
              key={routineStat.routine.id}
              accessibilityLabel={`${routineStat.routine.title}, ${routineStat.count} / ${routineStat.denominator}일, ${routinePercent}%`}
              style={[
                styles.monthRow,
                index > 0 && { borderTopWidth: HAIRLINE, borderTopColor: colors.separator },
              ]}
            >
              <View style={styles.monthRingWrap}>
                <RingProgress
                  size={22}
                  stroke={3}
                  progress={routineStat.ratio}
                  color={routineStat.color}
                  trackColor={colors.track}
                />
                <View style={[styles.monthRingDot, { backgroundColor: routineStat.color }]} />
              </View>
              <Text numberOfLines={1} style={[styles.monthTitle, { color: colors.label }]}>
                {routineStat.routine.title}
              </Text>
              <Text style={[styles.monthMeta, { color: colors.secondaryLabel }]}>
                {routineStat.count} / {routineStat.denominator}일
              </Text>
              <Text style={[styles.monthPercent, { color: colors.secondaryLabel }]}>
                {routinePercent}%
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** 달력의 하루 — 그날 달성률만큼 원 안에 시스템 블루 물이 아래에서 차오른다 */
function MonthDay({
  day,
  ratio,
  isToday,
  isFuture,
}: {
  day: number;
  ratio: number;
  isToday: boolean;
  isFuture: boolean;
}) {
  const { colors } = useTheme();
  const size = 32;
  const clamped = Math.max(0, Math.min(1, ratio));
  const filled = clamped > 0;
  const textColor =
    filled && clamped >= 0.5
      ? '#FFFFFF'
      : isToday
        ? colors.tint
        : isFuture
          ? colors.tertiaryLabel
          : colors.label;
  return (
    <View
      accessibilityLabel={`${day}일${filled ? `, ${Math.round(clamped * 100)}% 달성` : ''}`}
      style={[
        styles.monthDay,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.fill,
          borderWidth: isToday ? 2 : 0,
          borderColor: colors.tint,
          opacity: isFuture ? 0.5 : 1,
        },
      ]}
    >
      {filled ? (
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: Math.max(clamped * size, 3),
            backgroundColor: colors.tint,
          }}
        />
      ) : null}
      <Text
        allowFontScaling={false}
        style={[styles.monthDayText, { color: textColor, fontWeight: isToday ? '700' : '600' }]}
      >
        {day}
      </Text>
    </View>
  );
}

function StripCell({ label, value, first }: { label: string; value: string; first?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={styles.stripCell}>
      {!first ? (
        <View style={[styles.stripDivider, { backgroundColor: colors.separator }]} />
      ) : null}
      <Text style={[styles.stripLabel, { color: colors.secondaryLabel }]}>{label}</Text>
      <Text style={[styles.stripValue, { color: colors.label }]}>{value}</Text>
    </View>
  );
}

/* ───────────────────────────── 연간 ───────────────────────────── */

/** 연간 — 올해 요약(분기 4칸) + 12개월 막대 + 루틴별 도트 매트릭스 */
function YearBody({
  stat,
  reference,
  today,
  routines,
  completions,
  startKeys,
}: {
  stat: PeriodStat;
  reference: Date;
  today: Date;
  routines: Routine[];
  completions: CompletionLog;
  startKeys: ReadonlyMap<string, ISODateKey | ''>;
}) {
  const { colors } = useTheme();
  const year = reference.getFullYear();
  const buckets = useMemo(
    () => yearMonthBuckets(routines, completions, year, today, startKeys),
    [routines, completions, year, today, startKeys],
  );
  const quarters = useMemo(() => quarterSummaries(buckets), [buckets]);
  const percent = Math.round(stat.ratio * 100);
  const isThisYear = year === today.getFullYear();
  const cardBg = { backgroundColor: colors.surface };

  const bars: BarDatum[] = buckets.map((bucket) => ({
    key: String(bucket.month),
    label: `${bucket.month + 1}월`,
    ratio: bucket.ratio,
    track: true,
    highlight: isThisYear && bucket.month === today.getMonth(),
    dim: bucket.denominator === 0,
  }));

  return (
    <View style={styles.section}>
      {/* 올해 습관 달성률 + 진행 바 + 분기 4칸 */}
      <View style={[styles.card, cardBg, styles.yearSummaryCard]}>
        <View style={styles.yearSummaryTop}>
          <Text style={[styles.yearSummaryLabel, { color: colors.secondaryLabel }]}>
            {isThisYear ? '올해 습관 달성률' : `${year}년 습관 달성률`}
          </Text>
          <Text style={[styles.yearSummaryCount, { color: colors.secondaryLabel }]}>
            {groupDigits(stat.totalCompleted)} / {groupDigits(stat.totalDenominator)}건
          </Text>
        </View>
        <Text style={[styles.yearPercent, { color: colors.label }]}>
          <CountUp value={percent} />%
        </Text>
        <View style={[styles.yearBarTrack, { backgroundColor: colors.track }]}>
          {percent > 0 ? (
            <View
              style={[
                styles.yearBarFill,
                { backgroundColor: colors.tint, width: `${Math.max(percent, 2)}%` },
              ]}
            />
          ) : null}
        </View>
        <View style={[styles.yearDivider, { backgroundColor: colors.separator }]} />
        <View style={styles.quarterRow}>
          {quarters.map((quarter, index) => (
            <View key={quarter.quarter} style={styles.quarterCell}>
              {index > 0 ? (
                <View style={[styles.quarterDivider, { backgroundColor: colors.separator }]} />
              ) : null}
              <Text style={[styles.quarterLabel, { color: colors.secondaryLabel }]}>
                {quarter.quarter}분기
              </Text>
              <Text
                style={[
                  styles.quarterValue,
                  { color: quarter.denominator > 0 ? colors.label : colors.tertiaryLabel },
                ]}
              >
                {quarter.denominator > 0 ? `${Math.round(quarter.ratio * 100)}%` : '—'}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* 월별 달성률 — 12개월 막대 */}
      <View style={[styles.card, cardBg, styles.chartCard]}>
        <View style={styles.chartHead}>
          <Text style={[styles.cardTitle, { color: colors.label }]}>월별 달성률</Text>
          <Text style={[styles.chartRange, { color: colors.secondaryLabel }]}>1월 – 12월</Text>
        </View>
        <BarChart bars={bars} axisSide="left" height={110} barWidth={12} labelSize={12} />
      </View>

      {/* 루틴별 연간 기록 — 루틴마다 카드 하나, 12×31 도트 매트릭스 */}
      <View style={styles.recordBlock}>
        <View style={styles.yearRecordHead}>
          <Text style={[styles.blockTitle, { color: colors.label }]}>루틴별 연간 기록</Text>
          <Text style={[styles.yearRecordHint, { color: colors.secondaryLabel }]}>연간 달성률</Text>
        </View>
        <View style={styles.yearRoutineList}>
          {stat.routines.map((routineStat, index) => (
            <FadeIn key={routineStat.routine.id} index={index}>
              <YearRoutineRow
                stat={routineStat}
                completions={completions}
                reference={reference}
                today={today}
              />
            </FadeIn>
          ))}
        </View>
      </View>
    </View>
  );
}

/** 루틴별 기록 7일 점 한 칸 폭 */
const DOT_CELL = 18;
/** 요일 동그라미 지름 */
const BUBBLE = 36;

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  fixedHeader: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 10,
  },
  headerBlock: {
    gap: 2,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 22,
  },
  eyebrow: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  currentPill: {
    paddingHorizontal: 9,
    height: 22,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currentPillText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 42,
  },
  bigTitle: {
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -1.2,
    lineHeight: 41,
  },
  shareButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 2,
  },
  shareText: {
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  segmentBar: {
    marginTop: 10,
  },
  pager: {
    flex: 1,
    overflow: 'hidden',
  },
  pagerStrip: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    flexDirection: 'row',
  },
  previewPage: {
    overflow: 'hidden',
  },
  content: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 14,
    gap: 16,
  },
  shareBrand: {
    alignSelf: 'center',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
  },
  section: {
    gap: 16,
  },
  card: {
    borderRadius: 18,
  },
  listCard: {
    overflow: 'hidden',
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  blockTitle: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  recordBlock: {
    gap: 8,
  },

  /* 주간 */
  weekSummary: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 16,
  },
  bubbleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  bubbleCell: {
    alignItems: 'center',
    gap: 6,
  },
  bubbleLabel: {
    fontSize: 13,
    letterSpacing: -0.1,
  },
  bubbleRing: {
    width: BUBBLE + 8,
    height: BUBBLE + 8,
    borderRadius: (BUBBLE + 8) / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubble: {
    width: BUBBLE,
    height: BUBBLE,
    borderRadius: BUBBLE / 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubbleWater: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  bubbleNumber: {
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  recordHead: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingRight: 14,
  },
  dotHead: {
    flexDirection: 'row',
  },
  dotHeadLabel: {
    width: DOT_CELL,
    textAlign: 'center',
    fontSize: 12,
    letterSpacing: -0.1,
  },
  recordEmoji: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordEmojiText: {
    fontSize: 20,
  },
  recordText: {
    flex: 1,
    gap: 2,
  },
  recordMeta: {
    fontSize: 13,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  dotRow: {
    flexDirection: 'row',
  },
  dotCell: {
    width: DOT_CELL,
    alignItems: 'center',
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingBottom: 14,
  },
  heroText: {
    flex: 1,
    gap: 2,
  },
  heroCaption: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  heroValue: {
    fontSize: 48,
    fontWeight: '700',
    letterSpacing: -1.2,
    lineHeight: 54,
    fontVariant: ['tabular-nums'],
  },
  heroUnit: {
    fontSize: 24,
    fontWeight: '600',
    letterSpacing: 0,
  },
  heroSub: {
    fontSize: 15,
    fontWeight: '500',
    letterSpacing: -0.2,
    fontVariant: ['tabular-nums'],
  },
  metricRow: {
    flexDirection: 'row',
    borderTopWidth: HAIRLINE,
    paddingVertical: 12,
  },
  metric: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  metricLabel: {
    fontSize: 13,
    fontWeight: '500',
    letterSpacing: -0.1,
  },
  metricValue: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.4,
    fontVariant: ['tabular-nums'],
  },
  ringPercent: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  ringSub: {
    fontSize: 13,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    marginTop: 1,
  },
  summaryRows: {
    flex: 1,
  },
  summaryRow: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  summaryLabel: {
    fontSize: 15,
    fontWeight: '500',
    letterSpacing: -0.2,
  },
  summaryValue: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
  chartCard: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 14,
  },
  weekHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    height: 38,
    borderBottomWidth: HAIRLINE,
  },
  weekHeadLabel: {
    fontSize: 13,
    letterSpacing: -0.1,
  },
  weekRecordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 62,
    paddingHorizontal: 14,
  },
  weekRecordTitle: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  weekCell: {
    width: 31,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekDotCheck: {
    fontSize: 13,
    fontWeight: '800',
    lineHeight: 15,
    textAlign: 'center',
  },

  /* 월간 */
  calendarCard: {
    paddingHorizontal: 14,
    paddingTop: 16,
    paddingBottom: 14,
    gap: 12,
  },
  calendarHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 2,
  },
  calendarHeadRight: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  calendarPercent: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  calendarCount: {
    fontSize: 13,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  calendarWeekdays: {
    flexDirection: 'row',
  },
  calendarWeekday: {
    flex: 1,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '500',
  },
  calendarRows: {
    gap: 8,
  },
  calendarRow: {
    flexDirection: 'row',
  },
  calendarCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthDay: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  monthDayText: {
    fontSize: 15,
    letterSpacing: -0.2,
    fontVariant: ['tabular-nums'],
  },
  statStrip: {
    flexDirection: 'row',
    paddingVertical: 14,
  },
  stripCell: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  stripDivider: {
    position: 'absolute',
    left: 0,
    top: 2,
    bottom: 2,
    width: HAIRLINE,
  },
  stripLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  stripValue: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 54,
    paddingHorizontal: 14,
    gap: 12,
  },
  monthRingWrap: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthRingDot: {
    position: 'absolute',
    top: -1,
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  monthTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  monthMeta: {
    fontSize: 14,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  monthPercent: {
    fontSize: 14,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    width: 42,
    textAlign: 'right',
  },

  /* 연간 */
  yearSummaryCard: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 10,
  },
  yearSummaryTop: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  yearSummaryLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  yearSummaryCount: {
    fontSize: 13,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  yearPercent: {
    fontSize: 36,
    fontWeight: '800',
    letterSpacing: -1,
    lineHeight: 42,
    fontVariant: ['tabular-nums'],
  },
  yearBarTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  yearBarFill: {
    height: 6,
    borderRadius: 3,
  },
  yearDivider: {
    height: HAIRLINE,
    marginTop: 2,
  },
  quarterRow: {
    flexDirection: 'row',
    paddingTop: 4,
  },
  quarterCell: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  quarterDivider: {
    position: 'absolute',
    left: 0,
    top: 2,
    bottom: 2,
    width: HAIRLINE,
  },
  quarterLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  quarterValue: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  chartHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  chartRange: {
    fontSize: 13,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  yearRecordHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  yearRecordHint: {
    fontSize: 13,
    fontWeight: '500',
  },
  yearRoutineList: {
    gap: 10,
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

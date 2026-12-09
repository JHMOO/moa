import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';

type ScrollViewInstance = React.ComponentRef<typeof ScrollView>;

import { SegmentedControl } from '../components/SegmentedControl';
import { StatMonthTile } from '../components/StatMonthTile';
import { YearRoutineRow } from '../components/StatRoutineRow';
import { usePagerSwipe } from '../hooks/usePageSwipe';
import type { CompletionLog, Routine } from '../models/types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SCREEN_PADDING, fabBottom, useTheme } from '../theme';
import { addDays, fromDateKey, startOfWeek, toDateKey } from '../utils/date';
import {
  STATS_PERIODS,
  buildRoutineStartKeys,
  getMonthGrid,
  getPeriodStat,
  isRoutineDone,
  type PeriodStat,
  type StatsPeriod,
} from '../utils/periods';
import { getWeekDays, type WeekDay } from '../utils/week';
import { isRestDay } from '../utils/targets';
import { CountUp } from '../components/CountUp';
import { FadeIn } from '../components/FadeIn';
import { useDoneIntensity, useTargetFailed } from '../components/DoneIntensity';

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
  // 비교는 '바뀌기 전 오늘' 기준이어야 한다 (새 오늘로 비교하면 지난주로 남는다).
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

  const tileWidth = Math.floor((windowWidth - SCREEN_PADDING * 2 - TILE_GAP) / 2);

  /**
   * 기간 집계는 무겁다 (완료 기록 전체를 훑는다). 한 화면에 헤더·본문·양옆 미리보기로
   * 같은 기간을 여러 번 그리므로, 기록·루틴·기간이 그대로면 기준 날짜별로 한 번만 계산한다.
   */
  /** 루틴별 시작 날 — 로그가 바뀔 때 한 번만 계산해 모든 기간 집계에서 재사용한다 */
  const startKeys = useMemo(
    () => buildRoutineStartKeys(routines, completions),
    [routines, completions],
  );
  const statCache = useMemo(
    () => new Map<number, PeriodStat>(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [period, routines, completions, today],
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

  /** 한 기간 화면의 헤더(고정) 또는 본문(넘겨짐) */
  const renderSection = (reference: Date, part: 'header' | 'body', interactive: boolean) => {
    const current = isCurrentPeriod(period, reference, today);
    // 헤더는 집계가 필요 없다 — 본문만 계산한다
    const stat = part === 'body' ? statFor(reference) : EMPTY_STAT;
    const edit = interactive ? onEdit : noop;
    if (period === 'week') {
      return (
        <WeekSection
          part={part}
          stat={stat}
          days={getWeekDays(reference, today)}
          completions={completions}
          isCurrent={current}
          onGoToCurrent={goToCurrent}
          onEdit={edit}
        />
      );
    }
    if (period === 'month') {
      return (
        <MonthSection
          part={part}
          stat={stat}
          anchor={reference}
          monthGrid={getMonthGrid(reference, today)}
          completions={completions}
          tileWidth={tileWidth}
          isCurrent={current}
          onGoToCurrent={goToCurrent}
          onEdit={edit}
        />
      );
    }
    return (
      <YearSection
        part={part}
        stat={stat}
        reference={reference}
        today={today}
        isCurrent={current}
        onGoToCurrent={goToCurrent}
        completions={completions}
        onEdit={edit}
      />
    );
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
      // 공유 이미지에만 제목·로고 줄을 넣는다 — 한 프레임 그린 뒤 찍는다.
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

  const renderPreview = (reference: Date | null) => (
    <View pointerEvents="none" style={[styles.previewPage, { width: pageWidth }]}>
      {reference && !empty ? (
        <View style={[styles.content, { marginTop: -previewOffset }]}>
          {renderSection(reference, 'body', false)}
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={styles.root}>
      <View style={styles.root} {...panHandlers}>
        {/* 헤더(이번 주 · 2026년 11월 …)는 고정 — 넘기면 글자만 바뀐다 */}
        {empty ? null : (
          <View style={styles.fixedHeader}>
            {renderSection(anchor, 'header', true)}
            <Pressable
              onPress={shareCard}
              disabled={sharing}
              accessibilityRole="button"
              accessibilityLabel="달성 카드 공유"
              hitSlop={10}
              style={({ pressed }) => [
                styles.shareButton,
                { backgroundColor: colors.tintSoft, opacity: pressed || sharing ? 0.6 : 1 },
              ]}
            >
              <Text style={[styles.currentPillText, { color: colors.tint }]}>공유</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.pager}>
          <Animated.View
            style={[
              styles.strip,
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
                    {capturing ? renderSection(anchor, 'header', false) : null}
                    {renderSection(anchor, 'body', true)}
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

      {/* 주간 · 월간 · 연간 — 하단 탭바 바로 위에 고정 (좌우로 넘겨도 움직이지 않는다) */}
      <View
        pointerEvents="box-none"
        style={[styles.segmentDock, { bottom: fabBottom(insets.bottom) }]}
      >
        <View
          style={[
            styles.segmentCard,
            // 메인 탭바(4칸)의 3칸 폭만큼 — 가운데 정렬한 서브 바
            { width: Math.round(((windowWidth - SCREEN_PADDING * 2) * 3) / 4) },
            { backgroundColor: colors.background },
          ]}
        >
          <SegmentedControl
            segments={STATS_PERIODS}
            value={period}
            onChange={changePeriod}
            compact
          />
        </View>
      </View>
    </View>
  );
}

/** 기준 날짜를 한 기간(주·달·해) 앞뒤로 옮긴다 */
function shiftAnchor(period: StatsPeriod, current: Date, direction: -1 | 1): Date {
  if (period === 'week') return addDays(current, direction * 7);
  if (period === 'month') return new Date(current.getFullYear(), current.getMonth() + direction, 1);
  return new Date(current.getFullYear() + direction, 0, 1);
}

function noop() {
  /* 미리보기 화면은 누를 수 없다 */
}

/** 헤더만 그릴 때 넘기는 빈 집계 (헤더는 집계 값을 쓰지 않는다) */
const EMPTY_STAT: PeriodStat = {
  range: {
    period: 'week',
    startKey: '',
    lastKey: '',
    elapsedDays: 0,
    totalDays: 0,
    label: '',
    year: 0,
  },
  unit: '회',
  routines: [],
  totalCompleted: 0,
  totalDenominator: 0,
  ratio: 0,
  routinesAchieved: 0,
  activeDays: 0,
};

/** 과거를 보고 있을 때 헤더에 붙는 '이번 주로 / 이번 달로 / 올해로' */
function BackToCurrentPill({ label, onPress }: { label: string; onPress: () => void }) {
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
  part = 'body',
  stat,
  days,
  completions,
  isCurrent,
  onGoToCurrent,
  onEdit,
}: {
  /** 'header' = 고정 헤더만, 'body' = 넘겨지는 본문만 */
  part?: 'header' | 'body';
  stat: PeriodStat;
  days: WeekDay[];
  completions: CompletionLog;
  isCurrent: boolean;
  onGoToCurrent: () => void;
  onEdit: (routine: Routine) => void;
}) {
  const { colors } = useTheme();
  const intensity = useDoneIntensity();
  const isFailed = useTargetFailed();
  const first = days[0];
  const last = days[days.length - 1];
  // 주의 가운데(목요일)가 속한 달을 기준으로 "11월 넷째주"를 만든다 — 달을 넘는 주도 자연스럽다.
  const middle = days[3];
  const ordinal = WEEK_ORDINALS[Math.min(5, Math.ceil(middle.dayOfMonth / 7) - 1)];
  const monthOfWeek = Number(middle.dateKey.slice(5, 7));
  const yearOfWeek = Number(middle.dateKey.slice(0, 4));

  if (part === 'header') {
    return (
      <View style={styles.section}>
        {/* 월간과 같은 배치: 작은 머리글 + 큰 제목 */}
        <View style={styles.eyebrowRow}>
          <Text style={[styles.eyebrow, { color: colors.secondaryLabel }]}>
            {isCurrent ? '이번 주' : '지난 기록'} · {month(first)}.{first.dayOfMonth} —{' '}
            {month(last)}.{last.dayOfMonth}
          </Text>
          {isCurrent ? null : <BackToCurrentPill label="이번 주로" onPress={onGoToCurrent} />}
        </View>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={[styles.bigTitle, { color: colors.label }]}
        >
          {yearOfWeek}년 {monthOfWeek}월 {ordinal}주
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.section}>
      <PeriodSummary
        stat={stat}
        scopeLabel={isCurrent ? '이번 주' : `${monthOfWeek}월 ${ordinal}주`}
      />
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
        <FadeIn key={routineStat.routine.id} index={index}>
          <Pressable
            disabled
            accessibilityLabel={`${routineStat.routine.title} 주간`}
            style={({ pressed }) => [
              styles.weekRow,
              index > 0 && {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: colors.separator,
              },
              { opacity: pressed ? 0.6 : 1 },
            ]}
          >
            <Text numberOfLines={1} style={[styles.weekRoutineTitle, { color: colors.label }]}>
              {routineStat.routine.title}
            </Text>
            {days.map((day) => {
              const done = isRoutineDone(completions, day.dateKey, routineStat.routine.id);
              const failed = !done && isFailed(routineStat.routine.id, day.dateKey);
              // 쉬는 날(안 함)은 빈 테두리 대신 옅은 회색 점 — '안 한 날'로 보이지 않게
              const resting = !done && isRestDay(routineStat.routine, day.dateKey);
              return (
                <View key={day.dateKey} style={styles.weekCell}>
                  <View
                    style={[
                      styles.weekCircle,
                      {
                        borderColor:
                          done || resting
                            ? 'transparent'
                            : failed
                              ? colors.danger
                              : colors.hairline,
                        backgroundColor: done
                          ? routineStat.color
                          : resting
                            ? colors.track
                            : 'transparent',
                        opacity: done
                          ? intensity(routineStat.routine.id, day.dateKey)
                          : day.isFuture || resting || day.dateKey < routineStat.startKey
                            ? 0.4
                            : 1,
                      },
                    ]}
                  >
                    {done ? (
                      <Text style={styles.weekCheck}>✓</Text>
                    ) : failed ? (
                      <Text style={[styles.weekCheck, { color: colors.danger }]}>✕</Text>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </Pressable>
        </FadeIn>
      ))}
    </View>
  );
}

/** 월간 — 큰 % 요약 두 칸 + 2열 컴팩트 타일 */
function MonthSection({
  part = 'body',
  stat,
  anchor,
  monthGrid,
  completions,
  tileWidth,
  isCurrent,
  onGoToCurrent,
  onEdit,
}: {
  /** 'header' = 고정 헤더만, 'body' = 넘겨지는 본문만 */
  part?: 'header' | 'body';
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
  const monthNumber = anchor.getMonth() + 1;
  const year = anchor.getFullYear();
  const scopeLabel = isCurrent ? '이번 달' : `${monthNumber}월`;

  if (part === 'header') {
    return (
      <View style={styles.section}>
        <View style={styles.eyebrowRow}>
          <Text style={[styles.eyebrow, { color: colors.secondaryLabel }]}>
            {isCurrent ? '이번 달' : '지난 기록'}
          </Text>
          {isCurrent ? null : <BackToCurrentPill label="이번 달로" onPress={onGoToCurrent} />}
        </View>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={[styles.bigTitle, { color: colors.label }]}
        >
          {year}년 {monthNumber}월
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.section}>
      <PeriodSummary stat={stat} scopeLabel={scopeLabel} />

      <View style={[styles.tileGrid, { gap: TILE_GAP }]}>
        {stat.routines.map((routineStat, index) => (
          <FadeIn key={routineStat.routine.id} index={index}>
            <StatMonthTile
              stat={routineStat}
              monthGrid={monthGrid}
              completions={completions}
              width={tileWidth}
              onEdit={onEdit}
            />
          </FadeIn>
        ))}
      </View>
    </View>
  );
}

/** 연간 — 루틴별 1월~12월 × 1~31일 도트 매트릭스 */
function YearSection({
  part = 'body',
  stat,
  reference,
  today,
  isCurrent,
  onGoToCurrent,
  completions,
  onEdit,
}: {
  /** 'header' = 고정 헤더만, 'body' = 넘겨지는 본문만 */
  part?: 'header' | 'body';
  stat: PeriodStat;
  reference: Date;
  today: Date;
  isCurrent: boolean;
  onGoToCurrent: () => void;
  completions: CompletionLog;
  onEdit: (routine: Routine) => void;
}) {
  const { colors } = useTheme();
  const year = reference.getFullYear();

  if (part === 'header') {
    return (
      <View style={styles.section}>
        <View style={styles.eyebrowRow}>
          <Text style={[styles.eyebrow, { color: colors.secondaryLabel }]}>
            {isCurrent ? '올해' : '지난 기록'}
          </Text>
          {isCurrent ? null : <BackToCurrentPill label="올해로" onPress={onGoToCurrent} />}
        </View>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={[styles.bigTitle, { color: colors.label }]}
        >
          {year}년
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.section}>
      <PeriodSummary stat={stat} scopeLabel={isCurrent ? '올해' : `${year}년`} />

      <View>
        {stat.routines.map((routineStat, index) => (
          <FadeIn key={routineStat.routine.id} index={index}>
            <YearRoutineRow
              stat={routineStat}
              completions={completions}
              reference={reference}
              today={today}
              isFirst={index === 0}
              onEdit={onEdit}
            />
          </FadeIn>
        ))}
      </View>
    </View>
  );
}

/** 기간 요약 두 칸 (달성률 % · 목표 달성 개수) — 주간·월간·연간 공통 */
function PeriodSummary({ stat, scopeLabel }: { stat: PeriodStat; scopeLabel: string }) {
  const { colors } = useTheme();
  const percent = Math.round(stat.ratio * 100);
  return (
    <View style={styles.summaryRow}>
      <View style={styles.summaryCell}>
        <Text style={[styles.summaryCaption, { color: colors.secondaryLabel }]}>
          {scopeLabel} 습관 달성률
        </Text>
        <Text style={[styles.summaryNumber, { color: colors.label }]}>
          <CountUp value={percent} />
          <Text style={[styles.summaryUnit, { color: colors.tertiaryLabel }]}>%</Text>
        </Text>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.85}
          style={[styles.summarySub, { color: colors.secondaryLabel }]}
        >
          총 {stat.totalDenominator}건 중 {stat.totalCompleted}건 완료
        </Text>
      </View>
      <View style={styles.summaryCell}>
        <Text style={[styles.summaryCaption, { color: colors.secondaryLabel }]}>
          {scopeLabel} 목표 달성
        </Text>
        <Text style={[styles.summaryNumber, { color: colors.label }]}>
          <CountUp value={stat.routinesAchieved} />
          <Text style={[styles.summaryUnit, { color: colors.tertiaryLabel }]}>개</Text>
        </Text>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.85}
          style={[styles.summarySub, { color: colors.secondaryLabel }]}
        >
          루틴 {stat.routines.length}개 중 {stat.routinesAchieved}개 달성
        </Text>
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
    alignItems: 'center',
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
    paddingTop: 16,
    gap: 18,
  },
  fixedHeader: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 8,
  },
  shareButton: {
    position: 'absolute',
    right: SCREEN_PADDING,
    bottom: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  shareBrand: {
    alignSelf: 'center',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },
  pager: {
    flex: 1,
    overflow: 'hidden',
  },
  strip: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    flexDirection: 'row',
  },
  previewPage: {
    overflow: 'hidden',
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
    // 오른쪽 아래 '공유' 버튼과 겹치지 않게 비워 둔다 (작은 화면에서 '…넷째주'가 길다)
    marginRight: 56,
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

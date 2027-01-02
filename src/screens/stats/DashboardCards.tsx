import {
  cloneElement,
  isValidElement,
  memo,
  useRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';

import {
  CardFootText,
  CardFrame,
  SegmentBar,
  cardFrameStyles,
  segmentTrack,
} from '../../components/CardFrame';
import { CheckCircle } from '../../components/CheckCircle';
import { CountUp } from '../../components/CountUp';
import { CARD_GAP, cardWidthFor } from '../../components/RoutineCard';
import { RingProgress } from '../../components/RingProgress';
import { WaterBubble } from '../../components/WaterBubble';
import { emojiFont } from '../../constants/emojiFont';
import { useTheme } from '../../theme';
import { WEEKDAY_LABELS } from '../../utils/date';
import type { DashboardData, RoutineCardData, SegmentState, StatCardData } from './dashboardData';

type ViewInstance = React.ComponentRef<typeof View>;

/** 카드를 길게 눌렀을 때 — 그 카드를 들어 올려 메뉴를 띄운다 */
export interface CardMenuRequest {
  /** 들어 올려 다시 그릴 카드 */
  node: ReactNode;
  /** 화면(창) 기준 카드 자리 */
  rect: { x: number; y: number; width: number; height: number };
  /** 이 카드만 찍어 공유할 때 쓰는 뷰 */
  target: ViewInstance;
  /** 자세히 보기 */
  onOpen: () => void;
}

/** 누르면 세부 화면, 길게 누르면 카드 메뉴 */
export function LiftableCard({
  children,
  onOpen,
  onMenu,
  accessibilityLabel,
}: {
  children: ReactNode;
  onOpen?: () => void;
  onMenu?: (request: CardMenuRequest) => void;
  accessibilityLabel?: string;
}) {
  const ref = useRef<ViewInstance>(null);
  if (!onOpen) return <>{children}</>;
  return (
    <Pressable
      ref={ref}
      collapsable={false}
      onPress={onOpen}
      onLongPress={
        onMenu
          ? () => {
              const target = ref.current;
              if (!target) return;
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
              // 들어 올린 카드는 숫자가 다시 차오르지 않게 그린다
              const node = isValidElement(children)
                ? cloneElement(children as ReactElement<{ animate?: boolean }>, { animate: false })
                : children;
              target.measureInWindow((x, y, width, height) =>
                onMenu({ node, rect: { x, y, width, height }, target, onOpen }),
              );
            }
          : undefined
      }
      delayLongPress={320}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint="누르면 자세히 봅니다. 길게 누르면 공유 메뉴가 열립니다."
      style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.98 : 1 }] })}
    >
      {children}
    </Pressable>
  );
}

/* ───────────────────────── 히어로 카드 ───────────────────────── */

/** 큰 달성률 카드 — 기간별로 물 찬 동그라미(주 7개 · 한 달 달력 · 12달) */
export function HeroCard({
  data,
  width,
  animate = true,
}: {
  data: DashboardData;
  /** 카드 폭 */
  width: number;
  /** 숫자가 차오르는 효과 (공유 이미지에서는 끈다) */
  animate?: boolean;
}) {
  const { colors, neu } = useTheme();
  const inner = width - HERO_PADDING * 2;
  const delta = data.delta;
  const deltaColor =
    delta === null || delta === 0
      ? colors.secondaryLabel
      : delta > 0
        ? colors.success
        : colors.danger;
  return (
    <View
      style={[
        styles.hero,
        { width, backgroundColor: neu ? colors.background : colors.surface },
        neu ? neu.raised : null,
      ]}
    >
      <View style={styles.heroTop}>
        <View style={styles.heroText}>
          <Text numberOfLines={1} style={[styles.heroLabel, { color: colors.tertiaryLabel }]}>
            {data.heroLabel}
          </Text>
          <View style={styles.heroValueRow}>
            <Text style={[styles.heroValue, { color: colors.label }]}>
              {animate ? <CountUp value={data.percent} /> : data.percent}
              <Text style={styles.heroUnit}>%</Text>
            </Text>
            {delta !== null ? (
              <Text numberOfLines={1} style={[styles.heroDelta, { color: deltaColor }]}>
                {data.deltaLabel} {delta > 0 ? '+' : delta < 0 ? '−' : '±'}
                {Math.abs(delta)}%p
              </Text>
            ) : null}
          </View>
        </View>
        <RingProgress
          size={32}
          stroke={3}
          progress={data.stat.ratio}
          color={colors.tint}
          trackColor={colors.ringTrack}
        >
          <Ionicons name="chevron-forward" size={12} color={colors.tertiaryLabel} />
        </RingProgress>
      </View>
      {data.week ? <HeroWeek data={data.week} inner={inner} /> : null}
      {data.month ? <HeroMonth data={data.month} inner={inner} /> : null}
      {data.year ? <HeroYear data={data.year} inner={inner} /> : null}
    </View>
  );
}

function HeroWeek({ data, inner }: { data: NonNullable<DashboardData['week']>; inner: number }) {
  const { colors } = useTheme();
  const cell = (inner + 8) / 7;
  const size = Math.min(40, Math.floor(cell - 6));
  return (
    <View style={styles.weekRow}>
      {data.days.map((day, index) => (
        <View
          key={day.dateKey}
          style={styles.weekCell}
          accessibilityLabel={`${day.weekdayLabel} ${day.dayOfMonth}일, ${Math.round(
            (data.ratios[index] ?? 0) * 100,
          )}% 달성`}
        >
          <Text
            allowFontScaling={false}
            style={[
              styles.weekLabel,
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
            {day.weekdayLabel}
          </Text>
          <WaterBubble
            size={size}
            ratio={data.ratios[index] ?? 0}
            label={day.dayOfMonth}
            ring={day.isToday}
            future={day.isFuture}
          />
        </View>
      ))}
    </View>
  );
}

function HeroMonth({ data, inner }: { data: NonNullable<DashboardData['month']>; inner: number }) {
  const { colors } = useTheme();
  const size = Math.min(38, Math.floor(inner / 7 - 8));
  return (
    <View style={styles.monthBlock}>
      <View style={styles.monthRow}>
        {WEEKDAY_LABELS.map((label) => (
          <Text
            key={label}
            allowFontScaling={false}
            style={[styles.monthWeekday, { color: colors.secondaryLabel }]}
          >
            {label}
          </Text>
        ))}
      </View>
      {data.weeks.map((week, weekIndex) => (
        <View key={weekIndex} style={styles.monthRow}>
          {week.map((cell, cellIndex) => (
            <View key={cell?.dateKey ?? `blank-${cellIndex}`} style={styles.monthCell}>
              {cell ? (
                <WaterBubble
                  size={size}
                  fontSize={15}
                  ratio={data.ratios.get(cell.dateKey) ?? 0}
                  label={cell.day}
                  ring={cell.isToday}
                  future={cell.isFuture}
                />
              ) : null}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

function HeroYear({ data, inner }: { data: NonNullable<DashboardData['year']>; inner: number }) {
  const { colors } = useTheme();
  const size = Math.min(40, Math.floor(inner / 6 - 12));
  const rows = [data.buckets.slice(0, 6), data.buckets.slice(6, 12)];
  return (
    <View style={styles.yearBlock}>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} style={styles.yearRow}>
          {row.map((bucket) => {
            const future = data.currentMonth !== null && bucket.month > data.currentMonth;
            const empty = bucket.denominator === 0;
            return (
              <View
                key={bucket.month}
                style={styles.yearCell}
                accessibilityLabel={`${bucket.month + 1}월, ${
                  empty ? '기록 없음' : `${Math.round(bucket.ratio * 100)}%`
                }`}
              >
                <WaterBubble
                  size={size}
                  ratio={bucket.ratio}
                  label={bucket.month + 1}
                  ring={bucket.month === data.currentMonth}
                  future={future || empty}
                />
                <Text
                  allowFontScaling={false}
                  style={[styles.yearPercent, { color: colors.tertiaryLabel }]}
                >
                  {empty ? '—' : `${Math.round(bucket.ratio * 100)}%`}
                </Text>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/* ───────────────────────── 기록 3칸 ───────────────────────── */

/** 루틴 카드 틀의 기록 카드 — 이모지 · › · 작은 줄 → 값 → 설명 */
export const StatCard = memo(function StatCard({
  data,
  width,
}: {
  data: StatCardData;
  width: number;
}) {
  const { colors } = useTheme();
  return (
    <CardFrame
      width={width}
      topLeft={<Text style={[cardFrameStyles.emoji, emojiFont()]}>{data.emoji}</Text>}
      topRight={<Ionicons name="chevron-forward" size={15} color={colors.tertiaryLabel} />}
    >
      <Text numberOfLines={1} style={[cardFrameStyles.meta, { color: colors.tertiaryLabel }]}>
        {data.meta}
      </Text>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        style={[styles.statValue, { color: colors.label }]}
      >
        {data.value}
      </Text>
      <CardFootText>{data.foot}</CardFootText>
    </CardFrame>
  );
});

/* ───────────────────────── 루틴별 기록 ───────────────────────── */

/** 루틴 카드와 같은 모양의 기록 카드 (누를 수만 있고 체크는 바꾸지 않는다) */
export const StatRoutineCard = memo(function StatRoutineCard({
  data,
  width,
}: {
  data: RoutineCardData;
  width: number;
}) {
  const { colors, isDark } = useTheme();
  const track = segmentTrack(colors, isDark);
  const segmentColor = (state: SegmentState) => (state === 'done' ? data.color : track);
  return (
    <CardFrame
      width={width}
      tintColor={data.achieved ? data.color : null}
      topLeft={<Text style={[cardFrameStyles.emoji, emojiFont()]}>{data.routine.emoji}</Text>}
      topRight={<CheckCircle completed={data.achieved} color={data.color} size={22} />}
    >
      {data.streak ? (
        <Text numberOfLines={1} style={[cardFrameStyles.meta, { color: colors.tertiaryLabel }]}>
          {data.streak}
        </Text>
      ) : null}
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.78}
        style={[
          cardFrameStyles.title,
          { color: data.achieved ? colors.secondaryLabel : colors.label },
        ]}
      >
        {data.routine.title}
      </Text>
      <View style={cardFrameStyles.foot}>
        <SegmentBar
          segments={data.segments.map((state) => ({
            color: segmentColor(state),
            dim: state === 'dim',
          }))}
        />
        <CardFootText>{data.foot}</CardFootText>
      </View>
    </CardFrame>
  );
});

/* ───────────────────────── 대시보드 ───────────────────────── */

interface DashboardBodyProps {
  data: DashboardData;
  /** 본문 폭 (화면 폭 − 양옆 여백) */
  width: number;
  /** 누르기·길게 누르기 (미리보기에서는 없다) */
  onOpenPeriod?: () => void;
  onOpenRoutine?: (routineId: string) => void;
  onMenu?: (request: CardMenuRequest) => void;
}

/** 달성률 탭 첫 화면 — 히어로 카드 + 기록 3칸 + 루틴별 기록 카드 */
export const DashboardBody = memo(function DashboardBody({
  data,
  width,
  onOpenPeriod,
  onOpenRoutine,
  onMenu,
}: DashboardBodyProps) {
  const { colors } = useTheme();
  const cardWidth = cardWidthFor(width);
  return (
    <View style={styles.body}>
      <LiftableCard
        onOpen={onOpenPeriod}
        onMenu={onMenu}
        accessibilityLabel={`${data.heroLabel} ${data.percent}%`}
      >
        <HeroCard data={data} width={width} />
      </LiftableCard>

      <View style={styles.statRow}>
        {data.stats.map((stat) => (
          <LiftableCard
            key={stat.key}
            onOpen={onOpenPeriod}
            onMenu={onMenu}
            accessibilityLabel={`${stat.foot} ${stat.value}, ${stat.meta}`}
          >
            <StatCard data={stat} width={cardWidth} />
          </LiftableCard>
        ))}
      </View>

      <View style={styles.sectionHead}>
        <Text style={[styles.sectionTitle, { color: colors.label }]}>루틴별 기록</Text>
        {onOpenPeriod ? (
          <Pressable
            onPress={onOpenPeriod}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="루틴별 기록 모두 보기"
            style={({ pressed }) => [styles.seeAll, { opacity: pressed ? 0.5 : 1 }]}
          >
            <Text style={[styles.seeAllText, { color: colors.secondaryLabel }]}>모두 보기</Text>
            <Ionicons name="chevron-forward" size={13} color={colors.secondaryLabel} />
          </Pressable>
        ) : (
          <View style={styles.seeAll}>
            <Text style={[styles.seeAllText, { color: colors.secondaryLabel }]}>모두 보기</Text>
            <Ionicons name="chevron-forward" size={13} color={colors.secondaryLabel} />
          </View>
        )}
      </View>
      <RoutineCardGrid
        cards={data.routines}
        cardWidth={cardWidth}
        onOpenRoutine={onOpenRoutine}
        onMenu={onMenu}
      />
    </View>
  );
});

/** 루틴별 기록 카드 그리드 (3열) */
export function RoutineCardGrid({
  cards,
  cardWidth,
  onOpenRoutine,
  onMenu,
}: {
  cards: RoutineCardData[];
  cardWidth: number;
  onOpenRoutine?: (routineId: string) => void;
  onMenu?: (request: CardMenuRequest) => void;
}) {
  return (
    <View style={styles.grid}>
      {cards.map((card) => (
        <LiftableCard
          key={card.routine.id}
          onOpen={onOpenRoutine ? () => onOpenRoutine(card.routine.id) : undefined}
          onMenu={onMenu}
          accessibilityLabel={`${card.routine.title}, ${card.foot}${card.achieved ? ', 목표 달성' : ''}`}
        >
          <StatRoutineCard data={card} width={cardWidth} />
        </LiftableCard>
      ))}
    </View>
  );
}

/** 기록 3칸 한 줄 (공유 이미지용) */
export function StatCardRow({ stats, width }: { stats: StatCardData[]; width: number }) {
  const cardWidth = cardWidthFor(width);
  return (
    <View style={styles.statRow}>
      {stats.map((stat) => (
        <StatCard key={stat.key} data={stat} width={cardWidth} />
      ))}
    </View>
  );
}

const HERO_PADDING = 14;

const styles = StyleSheet.create({
  body: {
    gap: 14,
  },
  hero: {
    borderRadius: 20,
    padding: HERO_PADDING,
    paddingTop: 16,
    gap: 14,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  heroText: {
    flex: 1,
    gap: 2,
  },
  heroLabel: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  heroValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  heroValue: {
    fontSize: 40,
    fontWeight: '800',
    letterSpacing: -1.2,
    lineHeight: 46,
    fontVariant: ['tabular-nums'],
  },
  heroUnit: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  heroDelta: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.2,
    fontVariant: ['tabular-nums'],
  },
  weekRow: {
    flexDirection: 'row',
    marginHorizontal: -4,
  },
  weekCell: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  weekLabel: {
    fontSize: 12,
    letterSpacing: -0.2,
  },
  monthBlock: {
    gap: 2,
  },
  monthRow: {
    flexDirection: 'row',
  },
  monthWeekday: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  monthCell: {
    flex: 1,
    alignItems: 'center',
  },
  yearBlock: {
    gap: 10,
  },
  yearRow: {
    flexDirection: 'row',
  },
  yearCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  yearPercent: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  statRow: {
    flexDirection: 'row',
    gap: CARD_GAP,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.5,
    lineHeight: 25,
    fontVariant: ['tabular-nums'],
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  seeAll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
  },
  seeAllText: {
    fontSize: 14,
    fontWeight: '500',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: CARD_GAP,
  },
});

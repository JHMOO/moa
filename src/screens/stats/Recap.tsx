import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WaterBubble } from '../../components/WaterBubble';
import { emojiFont } from '../../constants/emojiFont';
import { routinePointColor, withAlpha } from '../../constants/emojiPalette';
import type { CompletionLog, ISODateKey, Routine } from '../../models/types';
import { recapColors, useTheme, type RecapPalette } from '../../theme';
import { WEEKDAY_LABELS_LONG } from '../../utils/date';
import { buildRecap, recapSlides, type RecapData, type RecapGrassCell } from '../../utils/recap';
import { captureView, shareImage } from './share';

/** 슬라이드 한 장이 머무는 시간 */
const SLIDE_MS = 5000;
const SIDE = 24;

/** `1853` → `1,853` */
function groupDigits(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

const pct = (ratio: number) => `${Math.round(ratio * 100)}%`;

/** 색을 흰색 쪽으로 t 만큼 섞는다 — 깊은 바탕 위에서 루틴 색 글자가 읽히게 */
function lighten(hex: string, t: number): string {
  const n = hex.replace('#', '');
  if (n.length !== 6) return hex;
  const mix = (i: number) =>
    Math.round(parseInt(n.slice(i, i + 2), 16) * (1 - t) + 255 * t)
      .toString(16)
      .padStart(2, '0');
  return `#${mix(0)}${mix(2)}${mix(4)}`;
}

/* ───────────────────────── 입구 카드 ───────────────────────── */

/**
 * 달성률 탭 대시보드 맨 위 '모아 YYYY 돌아보기' 입구 — 포인트 색 카드 + 흰 '▶ 보기' 알약.
 * 1월에는 '새해 선물' 줄을 단다.
 */
export const RecapEntryCard = memo(function RecapEntryCard({
  year,
  january,
  onOpen,
}: {
  year: number;
  january: boolean;
  onOpen?: () => void;
}) {
  const { colors } = useTheme();
  const ink = colors.onTint;
  return (
    <Pressable
      onPress={onOpen}
      disabled={!onOpen}
      accessibilityRole="button"
      accessibilityLabel={`${year}년 모아 돌아보기`}
      style={({ pressed }) => [
        styles.entry,
        { backgroundColor: colors.tint, transform: [{ scale: pressed ? 0.98 : 1 }] },
      ]}
    >
      <View style={styles.entryText}>
        {january ? (
          <Text style={[styles.entryEyebrow, { color: withAlpha('#FFFFFF', 0.78) }]}>
            새해 선물
          </Text>
        ) : null}
        <Text style={[styles.entryTitle, { color: ink }]}>{year}년 모아</Text>
        <Text style={[styles.entryBody, { color: withAlpha('#FFFFFF', 0.86) }]}>
          1년 동안 쌓은 기록을 돌아봐요
        </Text>
        <View style={styles.entryPill}>
          <Ionicons name="play" size={12} color={colors.tint} />
          <Text style={[styles.entryPillText, { color: colors.tint }]}>보기</Text>
        </View>
      </View>
      <View style={styles.entryDots}>
        {Array.from({ length: 9 }, (_, i) => (
          <View
            key={i}
            style={[
              styles.entryDot,
              { backgroundColor: withAlpha('#FFFFFF', 0.25 + (i % 3) * 0.2) },
            ]}
          />
        ))}
      </View>
    </Pressable>
  );
});

/* ───────────────────────── 플레이어 ───────────────────────── */

interface RecapPlayerProps {
  /** 보여 줄 해 (null 이면 닫혀 있다) */
  year: number | null;
  routines: readonly Routine[];
  completions: CompletionLog;
  startKeys: ReadonlyMap<string, ISODateKey | ''>;
  today: Date;
  onClose: () => void;
}

/**
 * '모아 YYYY 돌아보기' — 인스타 스토리처럼 넘기는 전체 화면 리캡.
 * - 슬라이드마다 약 5초, 위 막대가 차면 다음으로 (마지막 요약에서 멈춘다)
 * - 오른쪽 2/3 누르면 다음, 왼쪽 1/3 은 이전, 길게 누르면 멈춤
 * - 마지막 요약 카드만 찍어 공유한다
 * 움직임은 모두 네이티브 드라이버 (진행 막대 · 슬라이드 페이드/스케일).
 */
export function RecapPlayer({
  year,
  routines,
  completions,
  startKeys,
  today,
  onClose,
}: RecapPlayerProps) {
  const data = useMemo(
    () => (year === null ? null : buildRecap(routines, completions, year, today, startKeys)),
    [year, routines, completions, today, startKeys],
  );
  return (
    <Modal
      visible={year !== null && data !== null}
      animationType="fade"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      {data ? <RecapStory data={data} onClose={onClose} /> : null}
    </Modal>
  );
}

function RecapStory({ data, onClose }: { data: RecapData; onClose: () => void }) {
  const { isDark } = useTheme();
  const palette = recapColors(isDark);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const slides = useMemo(() => recapSlides(data), [data]);
  const [index, setIndex] = useState(0);
  /** '다시 보기' 로 처음부터 다시 틀 때 늘린다 */
  const [cycle, setCycle] = useState(0);
  const last = slides.length - 1;
  const kind = slides[index];

  const progress = useRef(new Animated.Value(0)).current;
  const appear = useRef(new Animated.Value(0)).current;
  /** 길게 눌러 멈춘 동안 true, 멈춘 자리(0~1)는 pausedValue */
  const paused = useRef(false);
  const pausedValue = useRef(0);

  const run = useCallback(
    (from: number) => {
      progress.setValue(from);
      Animated.timing(progress, {
        toValue: 1,
        duration: Math.max(0, SLIDE_MS * (1 - from)),
        easing: Easing.linear,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setIndex((current) => (current < last ? current + 1 : current));
      });
    },
    [progress, last],
  );

  // 새 슬라이드가 그려지기 전에 투명하게 돌려 놓고 페이드·스케일로 들어온다
  useLayoutEffect(() => {
    paused.current = false;
    appear.setValue(0);
    Animated.timing(appear, {
      toValue: 1,
      duration: 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
    if (index === last) {
      // 마지막 요약에서는 자동 재생을 멈춘다 (막대는 가득 찬 채로)
      progress.stopAnimation();
      progress.setValue(1);
    } else {
      run(0);
    }
    return () => progress.stopAnimation();
  }, [index, cycle, last, run, appear, progress]);

  const goTo = (next: number) => {
    const target = Math.max(0, Math.min(last, next));
    progress.stopAnimation();
    setIndex(target);
    // 첫 장에서 왼쪽을 누르면 같은 장을 처음부터 다시 튼다
    if (target === index) setCycle((c) => c + 1);
  };

  const onTap = (event: GestureResponderEvent) => {
    if (event.nativeEvent.pageX < width / 3) goTo(index - 1);
    else if (index < last) goTo(index + 1);
  };
  const onLongPress = () => {
    if (index === last) return;
    paused.current = true;
    progress.stopAnimation((value) => {
      pausedValue.current = value;
    });
  };
  const onPressOut = () => {
    if (!paused.current) return;
    paused.current = false;
    run(pausedValue.current);
  };

  const replay = () => {
    progress.stopAnimation();
    setIndex(0);
    setCycle((c) => c + 1);
  };

  const segmentGap = 4;
  const segmentWidth = (width - SIDE * 2 - segmentGap * (slides.length - 1)) / slides.length;
  const contentWidth = width - SIDE * 2;

  return (
    <View style={[styles.story, { backgroundColor: palette[kind] }]}>
      <View style={[styles.storyTop, { paddingTop: insets.top + 10 }]}>
        <View style={[styles.bars, { gap: segmentGap }]}>
          {slides.map((slide, i) => (
            <View
              key={slide}
              style={[styles.bar, { width: segmentWidth, backgroundColor: palette.track }]}
            >
              {i < index ? (
                <View style={[StyleSheet.absoluteFill, { backgroundColor: palette.ink }]} />
              ) : i === index ? (
                <Animated.View
                  style={[
                    styles.barFill,
                    {
                      width: segmentWidth,
                      backgroundColor: palette.ink,
                      transform: [
                        {
                          translateX: progress.interpolate({
                            inputRange: [0, 1],
                            outputRange: [-segmentWidth, 0],
                          }),
                        },
                      ],
                    },
                  ]}
                />
              ) : null}
            </View>
          ))}
        </View>
        <View style={styles.storyHead}>
          <Text style={[styles.storyHeadText, { color: palette.inkSecondary }]}>
            모아 {data.year} 돌아보기
          </Text>
          <Pressable
            onPress={onClose}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="돌아보기 닫기"
            style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
          >
            <Ionicons name="close" size={26} color={palette.ink} />
          </Pressable>
        </View>
      </View>

      <Pressable
        style={styles.stage}
        onPress={onTap}
        onLongPress={onLongPress}
        onPressOut={onPressOut}
        delayLongPress={220}
        accessibilityRole="button"
        accessibilityHint="오른쪽을 누르면 다음, 왼쪽을 누르면 이전, 길게 누르면 멈춥니다."
      >
        <Animated.View
          style={[
            styles.slide,
            { paddingBottom: insets.bottom + 24 },
            {
              opacity: appear,
              transform: [
                { scale: appear.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
              ],
            },
          ]}
        >
          {kind === 'total' ? (
            <TotalSlide data={data} palette={palette} width={contentWidth} />
          ) : kind === 'top' ? (
            <TopSlide data={data} palette={palette} />
          ) : kind === 'month' ? (
            <MonthSlide data={data} palette={palette} width={contentWidth} />
          ) : kind === 'perfect' ? (
            <PerfectSlide data={data} palette={palette} />
          ) : kind === 'grass' ? (
            <GrassSlide data={data} palette={palette} width={contentWidth} />
          ) : (
            <SummarySlide data={data} palette={palette} width={contentWidth} onReplay={replay} />
          )}
        </Animated.View>
      </Pressable>
    </View>
  );
}

/* ───────────────────────── 슬라이드 ───────────────────────── */

interface SlideProps {
  data: RecapData;
  palette: RecapPalette;
}

/** 0~1 사이 고정된 난수 (같은 seed 면 같은 값) — 흩뿌린 점 자리 */
function seeded(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** ① 'YYYY년, 당신은 N번 해냈어요' + 루틴 색 점 */
function TotalSlide({ data, palette, width }: SlideProps & { width: number }) {
  const colorsOf = useMemo(
    () => (data.routines.length > 0 ? data.routines.map(routinePointColor) : ['#0A84FF']),
    [data.routines],
  );
  const dotCount = Math.min(64, Math.max(16, Math.round(data.totalCompleted / 20)));
  const field = 240;
  const dots = useMemo(
    () =>
      Array.from({ length: dotCount }, (_, i) => {
        const size = 6 + Math.round(seeded(i + 1) * 14);
        return {
          left: seeded(i + 101) * (width - size),
          top: seeded(i + 201) * (field - size),
          size,
          color: colorsOf[i % colorsOf.length],
          opacity: 0.55 + seeded(i + 301) * 0.45,
        };
      }),
    [dotCount, width, colorsOf],
  );
  return (
    <View style={styles.center}>
      <Text style={[styles.lead, { color: palette.inkSecondary }]}>{data.year}년, 당신은</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.huge, { color: palette.ink }]}>
        {groupDigits(data.totalCompleted)}
      </Text>
      <Text style={[styles.after, { color: palette.ink }]}>번 해냈어요</Text>
      <View style={{ width, height: field, marginTop: 28 }}>
        {dots.map((dot, i) => (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: dot.left,
              top: dot.top,
              width: dot.size,
              height: dot.size,
              borderRadius: dot.size / 2,
              backgroundColor: dot.color,
              opacity: dot.opacity,
            }}
          />
        ))}
      </View>
      <Text style={[styles.foot, { color: palette.inkTertiary }]}>
        {data.routineCount}개 루틴 · {data.dayCount}일
      </Text>
    </View>
  );
}

/** ② 가장 꾸준했던 루틴 */
function TopSlide({ data, palette }: SlideProps) {
  const top = data.top;
  if (!top) return null;
  const color = routinePointColor(top.routine);
  return (
    <View style={styles.center}>
      <Text style={[styles.lead, { color: palette.inkSecondary }]}>가장 꾸준했던 루틴</Text>
      <View style={[styles.emojiCircle, { backgroundColor: withAlpha(color, 0.28) }]}>
        <Text style={[styles.bigEmoji, emojiFont()]}>{top.routine.emoji}</Text>
      </View>
      <Text numberOfLines={2} style={[styles.name, { color: palette.ink }]}>
        {top.routine.title}
      </Text>
      <Text style={[styles.percent, { color: lighten(color, 0.25) }]}>{pct(top.ratio)}</Text>
      <Text style={[styles.sub, { color: palette.inkSecondary }]}>
        {top.days}일 중 {top.count}일
      </Text>
      {top.longestRun > 1 ? (
        <Text style={[styles.flame, { color: palette.ink }]}>
          <Text style={emojiFont()}>🔥</Text> 최고 연속 {top.longestRun}일
        </Text>
      ) : null}
    </View>
  );
}

/** ③ 가장 빛났던 달 — 12달 물 찬 동그라미 */
function MonthSlide({ data, palette, width }: SlideProps & { width: number }) {
  const best = data.bestMonth;
  if (!best) return null;
  const column = width / 6;
  const bubble = Math.min(44, Math.floor(column - 14));
  const trend = data.monthTrend;
  return (
    <View style={styles.center}>
      <Text style={[styles.lead, { color: palette.inkSecondary }]}>가장 빛났던 달</Text>
      <Text style={[styles.monthBig, { color: palette.ink }]}>{best.month + 1}월</Text>
      <View style={[styles.monthGrid, { width }]}>
        {data.months.map((bucket) => {
          const has = bucket.denominator > 0;
          return (
            <View key={bucket.month} style={[styles.monthCell, { width: column }]}>
              <WaterBubble
                ratio={bucket.ratio}
                label={bucket.month + 1}
                size={bubble}
                fontSize={14}
                ring={bucket.month === best.month}
                future={!has}
              />
              <Text style={[styles.monthPct, { color: palette.inkTertiary }]}>
                {has ? pct(bucket.ratio) : '–'}
              </Text>
            </View>
          );
        })}
      </View>
      {trend ? (
        <>
          <Text style={[styles.trend, { color: palette.ink }]}>
            {trend.first.month + 1}월 {pct(trend.first.ratio)} → {trend.last.month + 1}월{' '}
            {pct(trend.last.ratio)}
          </Text>
          <Text style={[styles.sub, { color: palette.inkSecondary }]}>
            {trend.delta === 0
              ? '한 해 내내 같은 만큼 해냈어요'
              : `한 해 동안 ${Math.abs(trend.delta)}%p ${trend.delta > 0 ? '올랐어요' : '내려갔어요'}`}
          </Text>
        </>
      ) : null}
    </View>
  );
}

/** ④ 완벽한 날 + 최고 연속 */
function PerfectSlide({ data, palette }: SlideProps) {
  return (
    <View style={styles.center}>
      <Text style={[styles.lead, { color: palette.inkSecondary }]}>완벽한 날</Text>
      <Text style={[styles.huge, { color: palette.ink }]}>{data.perfectDays}일</Text>
      <Text style={[styles.sub, { color: palette.inkSecondary }]}>그날 할 루틴을 모두 해낸 날</Text>
      {data.bestRun ? (
        <View style={styles.runBox}>
          <Text style={[styles.flame, { color: palette.ink }]}>
            <Text style={emojiFont()}>🔥</Text> 최고 연속 {data.bestRun.count}일
          </Text>
          <Text numberOfLines={1} style={[styles.sub, { color: palette.inkTertiary }]}>
            <Text style={emojiFont()}>{data.bestRun.routine.emoji}</Text>{' '}
            {data.bestRun.routine.title}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/** 잔디 칸 색 — 빈 날은 트랙, 한 만큼 포인트 색이 진해진다 */
function grassColor(cell: RecapGrassCell, tint: string, palette: RecapPalette): string {
  if (!cell.inYear) return 'transparent';
  if (!cell.active || cell.ratio <= 0) return palette.track;
  return withAlpha(tint, 0.35 + cell.ratio * 0.65);
}

/** 53주 × 7일 잔디 (열 = 주, 행 = 월~일) */
const Heatmap = memo(function Heatmap({
  weeks,
  width,
  gap,
  tint,
  palette,
}: {
  weeks: RecapGrassCell[][];
  width: number;
  gap: number;
  tint: string;
  palette: RecapPalette;
}) {
  const cell = Math.max(2, (width - gap * (weeks.length - 1)) / weeks.length);
  return (
    <View style={{ flexDirection: 'row', gap }}>
      {weeks.map((week, w) => (
        <View key={w} style={{ gap }}>
          {week.map((day) => (
            <View
              key={day.dateKey}
              style={{
                width: cell,
                height: cell,
                borderRadius: Math.min(2, cell / 3),
                backgroundColor: grassColor(day, tint, palette),
              }}
            />
          ))}
        </View>
      ))}
    </View>
  );
});

/** ⑤ 1년 잔디 — 화면 폭에 53주를 다 넣으면 너무 작아 상반기·하반기 두 줄로 나눈다 */
function GrassSlide({ data, palette, width }: SlideProps & { width: number }) {
  const { colors } = useTheme();
  const tint = lighten(colors.tint, 0.1);
  const half = Math.ceil(data.grass.length / 2);
  const weak = data.weakWeekday;
  return (
    <View style={styles.center}>
      <Text style={[styles.lead, { color: palette.inkSecondary }]}>1년 잔디</Text>
      <Text style={[styles.grassTitle, { color: palette.ink }]}>
        {data.year}년의 {data.dayCount}일
      </Text>
      <View style={styles.grassBlock}>
        <Text style={[styles.grassLabel, { color: palette.inkTertiary }]}>1월 – 6월</Text>
        <Heatmap
          weeks={data.grass.slice(0, half)}
          width={width}
          gap={3}
          tint={tint}
          palette={palette}
        />
        <Text style={[styles.grassLabel, { color: palette.inkTertiary, marginTop: 14 }]}>
          7월 – 12월
        </Text>
        <Heatmap
          weeks={data.grass.slice(half)}
          width={width}
          gap={3}
          tint={tint}
          palette={palette}
        />
      </View>
      {weak ? (
        <>
          <Text style={[styles.trend, { color: palette.ink }]}>
            가장 약한 요일 {WEEKDAY_LABELS_LONG[weak.weekdayIndex]}
          </Text>
          <Text style={[styles.sub, { color: palette.inkSecondary }]}>
            평균 {pct(weak.ratio)} · 올해는 이날을 챙겨 봐요
          </Text>
        </>
      ) : (
        <Text style={[styles.trend, { color: palette.ink }]}>놓친 날 없이 꽉 채웠어요</Text>
      )}
    </View>
  );
}

/** ⑥ 요약 카드 (이 카드만 찍어 공유) + 공유하기 · 다시 보기 */
function SummarySlide({
  data,
  palette,
  width,
  onReplay,
}: SlideProps & { width: number; onReplay: () => void }) {
  const { colors } = useTheme();
  const cardRef = useRef<React.ComponentRef<typeof View>>(null);
  const [sharing, setSharing] = useState(false);
  const share = async () => {
    if (sharing || !cardRef.current) return;
    setSharing(true);
    try {
      const uri = await captureView(cardRef.current);
      await shareImage(uri, `모아 ${data.year} 돌아보기 공유`);
    } catch {
      // 취소하거나 찍지 못해도 그대로 둔다
    } finally {
      setSharing(false);
    }
  };
  const cells: Array<{ label: string; value: string }> = [
    { label: '최고 연속', value: data.bestRun ? `${data.bestRun.count}일` : '—' },
    { label: '완벽한 날', value: `${data.perfectDays}일` },
    { label: '가장 잘한 달', value: data.bestMonth ? `${data.bestMonth.month + 1}월` : '—' },
    { label: '꾸준왕', value: data.top ? data.top.routine.title : '—' },
  ];
  const cardWidth = Math.min(width, 360);
  const inner = cardWidth - 44;
  return (
    <View style={styles.center}>
      <View
        ref={cardRef}
        collapsable={false}
        style={[styles.summaryCard, { width: cardWidth, backgroundColor: palette.card }]}
      >
        <Text style={[styles.summaryTitle, { color: palette.ink }]}>{data.year} 모아</Text>
        <Text style={[styles.summaryPct, { color: palette.ink }]}>{pct(data.ratio)}</Text>
        <Text style={[styles.summarySub, { color: palette.inkSecondary }]}>
          습관 달성률 · {groupDigits(data.totalCompleted)}번 완료
        </Text>
        <View style={styles.summaryGrid}>
          {cells.map((cell) => (
            <View key={cell.label} style={styles.summaryCell}>
              <Text style={[styles.summaryLabel, { color: palette.inkTertiary }]}>
                {cell.label}
              </Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
                style={[styles.summaryValue, { color: palette.ink }]}
              >
                {cell.value}
              </Text>
            </View>
          ))}
        </View>
        <Heatmap
          weeks={data.grass}
          width={inner}
          gap={1}
          tint={lighten(colors.tint, 0.1)}
          palette={palette}
        />
        <Text style={[styles.summaryBrand, { color: palette.inkTertiary }]}>
          모아 · 매일의 루틴
        </Text>
      </View>
      <View style={[styles.summaryButtons, { width: cardWidth }]}>
        <Pressable
          onPress={share}
          disabled={sharing}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.summaryButton,
            { backgroundColor: palette.pill, opacity: sharing ? 0.6 : pressed ? 0.8 : 1 },
          ]}
        >
          <Text style={[styles.summaryButtonText, { color: palette.pillInk }]}>공유하기</Text>
        </Pressable>
        <Pressable
          onPress={onReplay}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.summaryButton,
            { backgroundColor: palette.button, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Text style={[styles.summaryButtonText, { color: palette.ink }]}>다시 보기</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  entry: {
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  entryText: {
    flex: 1,
    gap: 3,
  },
  entryEyebrow: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  entryTitle: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  entryBody: {
    fontSize: 13,
    fontWeight: '500',
  },
  entryPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
    paddingHorizontal: 14,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
  },
  entryPillText: {
    fontSize: 13,
    fontWeight: '800',
  },
  entryDots: {
    width: 72,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  entryDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  story: {
    flex: 1,
  },
  storyTop: {
    paddingHorizontal: SIDE,
    gap: 12,
  },
  bars: {
    flexDirection: 'row',
  },
  bar: {
    height: 3,
    borderRadius: 1.5,
    overflow: 'hidden',
  },
  barFill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
  storyHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  storyHeadText: {
    fontSize: 13,
    fontWeight: '700',
  },
  stage: {
    flex: 1,
  },
  slide: {
    flex: 1,
    paddingHorizontal: SIDE,
    justifyContent: 'center',
  },
  center: {
    alignItems: 'center',
  },
  lead: {
    fontSize: 21,
    fontWeight: '700',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  huge: {
    fontSize: 84,
    fontWeight: '900',
    letterSpacing: -3,
    fontVariant: ['tabular-nums'],
    marginTop: 8,
  },
  after: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  foot: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 24,
  },
  emojiCircle: {
    width: 200,
    height: 200,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 28,
  },
  bigEmoji: {
    fontSize: 96,
    lineHeight: 112,
  },
  name: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.8,
    textAlign: 'center',
  },
  percent: {
    fontSize: 72,
    fontWeight: '900',
    letterSpacing: -2.5,
    fontVariant: ['tabular-nums'],
  },
  sub: {
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 6,
  },
  flame: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 26,
  },
  monthBig: {
    fontSize: 80,
    fontWeight: '900',
    letterSpacing: -3,
    marginTop: 6,
    marginBottom: 28,
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 12,
  },
  monthCell: {
    alignItems: 'center',
    gap: 4,
  },
  monthPct: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  trend: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginTop: 36,
    textAlign: 'center',
  },
  runBox: {
    alignItems: 'center',
  },
  grassTitle: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.8,
    marginTop: 8,
  },
  grassBlock: {
    marginTop: 28,
  },
  grassLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 6,
  },
  summaryCard: {
    borderRadius: 24,
    padding: 22,
    gap: 6,
  },
  summaryTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  summaryPct: {
    fontSize: 64,
    fontWeight: '900',
    letterSpacing: -2.5,
    fontVariant: ['tabular-nums'],
    marginTop: 14,
  },
  summarySub: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: -4,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 16,
    marginTop: 18,
    marginBottom: 20,
  },
  summaryCell: {
    width: '50%',
    gap: 2,
    paddingRight: 8,
  },
  summaryLabel: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  summaryValue: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  summaryBrand: {
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 18,
  },
  summaryButtons: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 22,
  },
  summaryButton: {
    flex: 1,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryButtonText: {
    fontSize: 16,
    fontWeight: '800',
  },
});

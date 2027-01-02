import { ScreenHeader } from '../components/ScreenHeader';
import { memo, startTransition, useCallback, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { emojiFont } from '../constants/emojiFont';
import { routinePointColor } from '../constants/emojiPalette';

import { CARD_RADIUS, cardBackground } from '../components/CardFrame';
import { CheckCircle } from '../components/CheckCircle';
import { CARD_GAP, cardWidthFor } from '../components/RoutineCard';
import { SegmentedControl } from '../components/SegmentedControl';
import {
  PREVIEW_DIMENSIONS,
  UnifiedWidgetPreview,
  type DailyInfo,
  type PreviewKind,
  type PreviewSize,
} from '../components/UnifiedWidgetPreview';
import type { CompletionLog, CountLog, Routine } from '../models/types';
import { isAndroidWidgetAvailable } from '../storage/androidWidget';
import {
  endLiveActivity,
  readLiveActivity,
  startLiveActivity,
  type LiveActivityInfo,
} from '../storage/liveActivity';
import { buildStatsWidgetPayload, buildTodayWidgetPayload } from '../storage/widgetSnapshot';
import {
  WIDGET_PERIOD_OPTIONS,
  normalizeStatsView,
  type WidgetSettings,
} from '../storage/widgetSettings';
import { HAIRLINE, RADIUS, SCREEN_PADDING, useTheme } from '../theme';
import { fromDateKey, weekdayIndex } from '../utils/date';

interface WidgetScreenProps {
  routines: Routine[];
  completions: CompletionLog;
  /** 하루 목표 횟수 루틴의 날짜별 횟수 — 월간 미리보기의 '오늘 n/m'·덜 한 칸 */
  counts?: CountLog;
  todayDateKey: string;
  bottomPadding: number;
  settings: WidgetSettings;
  /** 마지막 스냅샷 저장 시각 (HH:MM:SS) */
  syncedAt: string | null;
  onUpdateSettings: (patch: Partial<WidgetSettings>) => void;
  onToggleRoutine: (routineId: string) => void;
  onSelectAllRoutines: () => void;
  onToggleCompletion: (routineId: string) => void;
}

const PERIOD_SEGMENTS = WIDGET_PERIOD_OPTIONS.map((option) => ({
  key: option.key,
  label: option.label,
}));

const SIZE_LABEL: Record<PreviewSize, string> = {
  small: '작게',
  medium: '중간',
  large: '크게',
  xl: '아주 크게 · iOS 27',
};

/** 초대형(세로)은 iOS 27 아이폰에서만 고를 수 있다 */
const SIZES: PreviewSize[] =
  Platform.OS === 'ios' ? ['small', 'medium', 'large', 'xl'] : ['small', 'medium', 'large'];

const KIND_SEGMENTS: ReadonlyArray<{ key: PreviewKind; label: string }> = [
  { key: 'today', label: '오늘' },
  { key: 'week', label: '이번 주' },
  { key: 'month', label: '이번 달' },
  { key: 'year', label: '올해' },
];

/**
 * 실시간 현황 — 루틴 하나를 골라 잠금화면·애플워치 스마트 스택에 띄운다 (iOS 18+).
 * 하나만 고를 수 있고, 같은 칩을 다시 누르거나 '끄기'를 누르면 내린다.
 */
function LiveActivityBlock({ routines }: { routines: Routine[] }) {
  const { colors } = useTheme();
  const [info, setInfo] = useState<LiveActivityInfo>(() => readLiveActivity());
  const [failed, setFailed] = useState(false);
  if (!info.supported) return null;

  const choose = (routineId: string | null) => {
    if (routineId === null || routineId === info.routineId) {
      endLiveActivity();
      setFailed(false);
      setInfo({ ...info, routineId: null, running: false });
      return;
    }
    const ok = startLiveActivity(routineId);
    setFailed(!ok);
    setInfo({ ...readLiveActivity(), routineId: ok ? routineId : info.routineId });
  };

  const hint = !info.enabled
    ? '아이폰 설정 › 모아에서 실시간 현황을 켜야 보여요.'
    : failed
      ? '띄우지 못했어요. 잠시 뒤 다시 눌러 주세요.'
      : '잠금화면과 애플워치에 띄워요. 워치에서 누르거나 더블 탭하면 바로 체크돼요.';

  return (
    <View style={[styles.liveCard, { backgroundColor: colors.surface }]}>
      <Text style={[styles.rowLabel, { color: colors.label }]}>잠금화면·애플워치 실시간 현황</Text>
      <View style={styles.chips}>
        {routines.map((routine) => {
          const active = info.routineId === routine.id;
          return (
            <Pressable
              key={routine.id}
              onPress={() => choose(routine.id)}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              style={({ pressed }) => [
                styles.chip,
                {
                  backgroundColor: active ? colors.label : colors.fill,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <Text style={[styles.chipEmoji, emojiFont()]}>{routine.emoji}</Text>
              <Text
                numberOfLines={1}
                style={[
                  styles.chipText,
                  { color: active ? colors.background : colors.secondaryLabel },
                ]}
              >
                {routine.title}
              </Text>
            </Pressable>
          );
        })}
        {info.routineId ? (
          <Pressable
            onPress={() => choose(null)}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.chip,
              { backgroundColor: colors.fill, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Text style={[styles.chipText, { color: colors.secondaryLabel }]}>끄기</Text>
          </Pressable>
        ) : null}
      </View>
      <Text style={[styles.caption, { color: failed ? colors.danger : colors.tertiaryLabel }]}>
        {hint}
      </Text>
    </View>
  );
}

const WEEKDAY_SHORT = ['일', '월', '화', '수', '목', '금', '토'];

/**
 * 위젯 탭 — 맨 위 '위젯 미리보기' 카드(누르면 탭 안에서 미리보기 화면이 밀려 들어온다),
 * 위젯에 보일 루틴 카드(루틴 탭과 같은 정사각형 카드, 누르면 켜고 끈다), 그 아래 설정 목록.
 * 무거운 위젯 미리보기는 첫 화면에 그리지 않고 미리보기 화면을 열 때만 그린다.
 * (iOS 는 크기·기간을 홈 화면에서 고른다)
 */
export function WidgetScreen({
  routines,
  completions,
  counts,
  todayDateKey,
  bottomPadding,
  settings,
  syncedAt,
  onUpdateSettings,
  onToggleRoutine,
  onSelectAllRoutines,
  onToggleCompletion,
}: WidgetScreenProps) {
  const { colors } = useTheme();
  const { width: pageWidth } = useWindowDimensions();
  const contentWidth = pageWidth - SCREEN_PADDING * 2;
  const cardWidth = cardWidthFor(contentWidth);

  const selectedIds = settings.selectedRoutineIds;
  const isSelected = (id: string) => selectedIds === null || selectedIds.includes(id);
  const selectedCount =
    selectedIds === null
      ? routines.length
      : routines.filter((routine) => selectedIds.includes(routine.id)).length;
  const allSelected = selectedCount === routines.length;

  /* ── 미리보기 화면 (탭 안에서 밀려 들어오는 화면) ── */
  const [previewOpen, setPreviewOpen] = useState(false);
  /** 밀려 들어오는 움직임이 끝난 뒤에 무거운 미리보기를 그린다 */
  const [previewReady, setPreviewReady] = useState(false);
  const slide = useRef(new Animated.Value(0)).current;
  const pageWidthRef = useRef(pageWidth);
  pageWidthRef.current = pageWidth;

  const openPreview = useCallback(() => {
    setPreviewOpen(true);
    slide.setValue(0);
    Animated.timing(slide, {
      toValue: 1,
      duration: 340,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => startTransition(() => setPreviewReady(true)));
  }, [slide]);
  const closePreview = useCallback(() => {
    Animated.timing(slide, {
      toValue: 0,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        setPreviewOpen(false);
        setPreviewReady(false);
      }
    });
  }, [slide]);

  /** 미리보기 화면 왼쪽 끝을 오른쪽으로 밀면 돌아간다 (iOS 뒤로 가기 제스처) */
  const edgePan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_e, g) =>
          g.x0 < 28 && g.dx > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderMove: (_e, g) => {
          const width = pageWidthRef.current || 1;
          slide.setValue(Math.max(0, Math.min(1, 1 - g.dx / width)));
        },
        onPanResponderRelease: (_e, g) => {
          if (g.dx > pageWidthRef.current * 0.33 || g.vx > 0.5) {
            closePreview();
          } else {
            Animated.spring(slide, {
              toValue: 1,
              useNativeDriver: true,
              speed: 20,
              bounciness: 0,
            }).start();
          }
        },
        onPanResponderTerminate: () => {
          Animated.spring(slide, { toValue: 1, useNativeDriver: true, speed: 20 }).start();
        },
      }),
    [slide, closePreview],
  );

  return (
    <View style={styles.root}>
      <Animated.View
        style={[
          styles.root,
          {
            transform: [
              {
                translateX: slide.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, -pageWidth * 0.28],
                }),
              },
            ],
          },
        ]}
        pointerEvents={previewOpen ? 'none' : 'auto'}
      >
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
          showsVerticalScrollIndicator={false}
        >
          <ScreenHeader title="위젯" eyebrow={syncedAt ? `동기화 ${syncedAt}` : '동기화 준비 중'} />

          <PreviewButton onPress={openPreview} />

          <View style={styles.block}>
            <View style={styles.sectionHead}>
              <Text style={[styles.sectionTitle, { color: colors.label }]}>위젯에 보일 루틴</Text>
              <View style={styles.sectionRight}>
                <Text style={[styles.count, { color: colors.tint }]}>
                  {selectedCount}/{routines.length}
                </Text>
                {routines.length > 0 && !allSelected ? (
                  <Pressable
                    onPress={onSelectAllRoutines}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel="루틴 전체 선택"
                    style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
                  >
                    <Text style={[styles.count, { color: colors.tint }]}>· 전체</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
            <Text style={[styles.helper, { color: colors.secondaryLabel }]}>
              누르면 켜지고 꺼져요. 위젯에는 이 순서대로 보여요.
            </Text>
            {routines.length === 0 ? (
              <Text style={[styles.helper, { color: colors.tertiaryLabel }]}>
                '루틴' 화면에서 루틴을 추가하면 여기에서 고를 수 있어요.
              </Text>
            ) : (
              <View style={styles.grid}>
                {routines.map((routine) => (
                  <WidgetRoutineCard
                    key={routine.id}
                    routine={routine}
                    selected={isSelected(routine.id)}
                    width={cardWidth}
                    onToggle={onToggleRoutine}
                  />
                ))}
              </View>
            )}
          </View>

          <View style={[styles.group, { backgroundColor: colors.surface }]}>
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: colors.label }]}>완료한 항목 표시</Text>
              <Switch
                value={settings.showCompleted}
                onValueChange={(value) => onUpdateSettings({ showCompleted: value })}
                trackColor={{ false: colors.track, true: colors.tint }}
                thumbColor="#FFFFFF"
                ios_backgroundColor={colors.track}
                style={styles.switch}
              />
            </View>
            {isAndroidWidgetAvailable ? (
              <>
                <View style={[styles.rowSeparator, { backgroundColor: colors.separator }]} />
                <View style={styles.row}>
                  <Text style={[styles.rowLabel, { color: colors.label }]}>달성률 위젯 기간</Text>
                  <View style={styles.control}>
                    <SegmentedControl
                      segments={PERIOD_SEGMENTS}
                      value={settings.statsPeriod}
                      onChange={(period) =>
                        onUpdateSettings(normalizeStatsView(settings.statsSize, period))
                      }
                    />
                  </View>
                </View>
              </>
            ) : null}
          </View>

          <LiveActivityBlock routines={routines} />
        </ScrollView>
      </Animated.View>

      {previewOpen ? (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: colors.background,
              transform: [
                {
                  translateX: slide.interpolate({
                    inputRange: [0, 1],
                    outputRange: [pageWidth, 0],
                  }),
                },
              ],
            },
          ]}
          {...edgePan.panHandlers}
        >
          <View style={styles.detailBar}>
            <Pressable
              onPress={closePreview}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="위젯으로 돌아가기"
              style={({ pressed }) => [styles.backButton, { opacity: pressed ? 0.5 : 1 }]}
            >
              <Ionicons name="chevron-back" size={24} color={colors.tint} />
              <Text style={[styles.backText, { color: colors.tint }]}>위젯</Text>
            </Pressable>
          </View>
          <PreviewScreen
            ready={previewReady}
            routines={routines}
            completions={completions}
            counts={counts}
            settings={settings}
            todayDateKey={todayDateKey}
            width={contentWidth}
            bottomPadding={bottomPadding}
            onToggleCompletion={onToggleCompletion}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

/** 맨 위 '위젯 미리보기' 카드 — 작은 위젯 모양 그림 + 제목 + 둥근 › 버튼 */
function PreviewButton({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();
  const dot = (color: string, key: number) => (
    <View key={key} style={[styles.illuDot, { backgroundColor: color }]} />
  );
  const tile = (flex: number, dots: string[], key: string) => (
    <View key={key} style={[styles.illuTile, { flex, backgroundColor: colors.fill }]}>
      <View style={styles.illuDots}>{dots.map(dot)}</View>
      <View style={[styles.illuBar, { backgroundColor: colors.separator }]} />
    </View>
  );
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="위젯 미리보기"
      accessibilityHint="오늘 · 이번 주 · 이번 달 · 올해 위젯을 크기별로 봅니다."
      style={({ pressed }) => [
        styles.previewCard,
        { backgroundColor: colors.surface, transform: [{ scale: pressed ? 0.98 : 1 }] },
      ]}
    >
      <View style={styles.illu}>
        {tile(1, ['#FF9F0A', '#0A84FF'], 'a')}
        {tile(1.8, ['#FF9F0A', '#0A84FF', '#5E5CE6'], 'b')}
        {tile(1, ['#FF9F0A', '#0A84FF'], 'c')}
      </View>
      <View style={styles.previewFoot}>
        <View style={styles.previewText}>
          <Text style={[styles.previewTitle, { color: colors.label }]}>위젯 미리보기</Text>
          <Text numberOfLines={1} style={[styles.previewSub, { color: colors.secondaryLabel }]}>
            오늘 · 이번 주 · 이번 달 · 올해, 크기별로
          </Text>
        </View>
        <View style={[styles.previewGo, { backgroundColor: colors.tint }]}>
          <Ionicons name="chevron-forward" size={18} color={colors.onTint} />
        </View>
      </View>
    </Pressable>
  );
}

/**
 * 위젯에 보일 루틴 칸 — 고른 것만 알아보면 되므로 낮은 한 줄 칸 (2027-01-02 사용자 요청).
 * 켠 칸은 루틴 색으로 옅게 물들고 체크 원이 찬다, 끈 칸은 기본 면 + 흐린 이름.
 */
const WidgetRoutineCard = memo(function WidgetRoutineCard({
  routine,
  selected,
  width,
  onToggle,
}: {
  routine: Routine;
  selected: boolean;
  width: number;
  onToggle: (routineId: string) => void;
}) {
  const { colors, isDark } = useTheme();
  const color = routinePointColor(routine);
  return (
    <Pressable
      onPress={() => onToggle(routine.id)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={routine.title}
      style={({ pressed }) => [
        styles.card,
        {
          width,
          backgroundColor: cardBackground(colors, isDark, selected ? color : null),
          transform: [{ scale: pressed ? 0.96 : 1 }],
        },
      ]}
    >
      <Text style={[styles.cardEmoji, emojiFont()]}>{routine.emoji}</Text>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.78}
        style={[styles.cardTitle, { color: selected ? colors.label : colors.secondaryLabel }]}
      >
        {routine.title}
      </Text>
      <CheckCircle completed={selected} color={color} size={18} />
    </Pressable>
  );
});

/**
 * 위젯 미리보기 화면 — 종류(오늘·이번 주·이번 달·올해)를 고르고 크기별로 세로로 늘어놓는다.
 * 고른 종류의 위젯 값만 만든다 (무거운 위젯 집계를 여기서만 한다).
 */
const PreviewScreen = memo(function PreviewScreen({
  ready,
  routines,
  completions,
  counts,
  settings,
  todayDateKey,
  width,
  bottomPadding,
  onToggleCompletion,
}: {
  ready: boolean;
  routines: Routine[];
  completions: CompletionLog;
  counts: CountLog | undefined;
  settings: WidgetSettings;
  todayDateKey: string;
  width: number;
  bottomPadding: number;
  onToggleCompletion: (routineId: string) => void;
}) {
  const [kind, setKind] = useState<PreviewKind>('today');
  const changeKind = (next: PreviewKind) => startTransition(() => setKind(next));
  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
      showsVerticalScrollIndicator={false}
    >
      <ScreenHeader title="위젯 미리보기" eyebrow="홈 화면 · 크기별" />
      <SegmentedControl segments={KIND_SEGMENTS} value={kind} onChange={changeKind} large />
      {ready ? (
        <KindPreviews
          kind={kind}
          routines={routines}
          completions={completions}
          counts={counts}
          settings={settings}
          todayDateKey={todayDateKey}
          width={width}
          onToggleCompletion={onToggleCompletion}
        />
      ) : (
        <View style={styles.previewsPlaceholder} />
      )}
    </ScrollView>
  );
});

/** 한 종류의 위젯을 크기별로 세로로 */
const KindPreviews = memo(function KindPreviews({
  kind,
  routines,
  completions,
  counts,
  settings,
  todayDateKey,
  width,
  onToggleCompletion,
}: {
  kind: PreviewKind;
  routines: Routine[];
  completions: CompletionLog;
  counts: CountLog | undefined;
  settings: WidgetSettings;
  todayDateKey: string;
  width: number;
  onToggleCompletion: (routineId: string) => void;
}) {
  const { colors } = useTheme();
  const today = useMemo(() => fromDateKey(todayDateKey), [todayDateKey]);
  const dateLabel = `${today.getMonth() + 1}월 ${today.getDate()}일 ${WEEKDAY_SHORT[today.getDay()]}`;
  const todayIndex = weekdayIndex(today);

  // 미리보기는 크기마다 자르지 않고 전체 목록을 실어 미리보기가 들어가는 만큼 그린다
  const todayPayload = useMemo(
    () =>
      kind === 'today'
        ? buildTodayWidgetPayload(routines, completions, { ...settings, todaySize: 'large' }, today)
        : undefined,
    [kind, routines, completions, settings, today],
  );
  const statsPayload = useMemo(
    () =>
      kind === 'today'
        ? undefined
        : buildStatsWidgetPayload(
            routines,
            completions,
            { ...settings, statsSize: 'large', statsPeriod: kind },
            today,
            counts,
          ),
    [kind, routines, completions, settings, today, counts],
  );
  const dailyById = useMemo(() => {
    const map = new Map<string, DailyInfo>();
    for (const routine of routines) {
      if (typeof routine.dailyTarget !== 'number' || routine.dailyTarget < 1) continue;
      map.set(routine.id, {
        target: routine.dailyTarget,
        mode: routine.targetMode === 'atMost' ? 'atMost' : 'atLeast',
        today: counts?.[`${todayDateKey}#${routine.id}`] ?? 0,
      });
    }
    return map;
  }, [routines, counts, todayDateKey]);
  const dailyOf = (id: string) => dailyById.get(id);
  const scale = Math.min(1, width / PREVIEW_DIMENSIONS.large.width);

  return (
    <View style={styles.sizes}>
      {SIZES.map((size) => {
        const dims = PREVIEW_DIMENSIONS[size];
        return (
          <View key={size} style={styles.sizeBlock}>
            <Text style={[styles.sizeLabel, { color: colors.secondaryLabel }]}>
              {SIZE_LABEL[size]}
            </Text>
            <View style={styles.sizeCenter}>
              <View style={{ width: dims.width * scale, height: dims.height * scale }}>
                <View
                  style={{
                    position: 'absolute',
                    left: (dims.width * scale - dims.width) / 2,
                    top: (dims.height * scale - dims.height) / 2,
                    transform: [{ scale }],
                  }}
                >
                  <UnifiedWidgetPreview
                    kind={kind}
                    size={size}
                    today={todayPayload}
                    stats={statsPayload}
                    dateLabel={dateLabel}
                    dailyOf={dailyOf}
                    todayIndex={todayIndex}
                    onToggle={onToggleCompletion}
                  />
                </View>
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  /** iOS Switch 기본 alignSelf:'flex-start' 를 덮어 줄 가운데에 */
  switch: { alignSelf: 'center' },
  root: {
    flex: 1,
  },
  content: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 10,
    gap: 16,
  },
  previewsPlaceholder: {
    height: 600,
  },
  previewCard: {
    borderRadius: CARD_RADIUS,
    padding: 14,
    gap: 14,
  },
  illu: {
    flexDirection: 'row',
    gap: 6,
    height: 52,
  },
  illuTile: {
    borderRadius: 10,
    padding: 8,
    justifyContent: 'space-between',
  },
  illuDots: {
    flexDirection: 'row',
    gap: 5,
  },
  illuDot: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  illuBar: {
    height: 4,
    borderRadius: 2,
    width: '70%',
  },
  previewFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  previewText: {
    flex: 1,
    gap: 2,
  },
  previewTitle: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  previewSub: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  previewGo: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  block: {
    gap: 8,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  sectionRight: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  count: {
    fontSize: 15,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  helper: {
    fontSize: 12.5,
    fontWeight: '500',
    lineHeight: 17,
    marginTop: -4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: CARD_GAP,
    marginTop: 4,
  },
  card: {
    height: 44,
    borderRadius: 14,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardEmoji: {
    fontSize: 17,
    lineHeight: 21,
  },
  cardTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: -0.3,
    lineHeight: 18,
  },
  group: {
    borderRadius: RADIUS.card,
    paddingHorizontal: 16,
  },
  row: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 8,
  },
  rowSeparator: {
    height: HAIRLINE,
  },
  rowLabel: {
    fontSize: 16,
    fontWeight: '500',
    letterSpacing: -0.3,
  },
  control: {
    width: 168,
  },
  liveCard: {
    borderRadius: RADIUS.card,
    padding: 16,
    gap: 10,
  },
  caption: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 16,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 30,
    paddingHorizontal: 10,
    borderRadius: 999,
    maxWidth: 170,
  },
  chipEmoji: {
    fontSize: 12,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  detailBar: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: SCREEN_PADDING - 8,
    paddingRight: SCREEN_PADDING,
    marginTop: 10,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backText: {
    fontSize: 17,
    fontWeight: '500',
    letterSpacing: -0.3,
  },
  sizes: {
    gap: 22,
  },
  sizeBlock: {
    gap: 8,
  },
  sizeLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  sizeCenter: {
    alignItems: 'center',
  },
});

import { ScreenHeader } from '../components/ScreenHeader';
import { memo, startTransition, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  LayoutAnimation,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { emojiFont } from '../constants/emojiFont';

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
  type WidgetSize,
  type WidgetStatsPeriod,
} from '../storage/widgetSettings';
import { SCREEN_PADDING, useTheme } from '../theme';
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
  small: '소형',
  medium: '중형',
  large: '대형',
  xl: '초대형',
};

/** 초대형(세로)은 iOS 27 아이폰에서만 고를 수 있다 */
const SIZES: PreviewSize[] =
  Platform.OS === 'ios' ? ['small', 'medium', 'large', 'xl'] : ['small', 'medium', 'large'];

const KINDS: { kind: PreviewKind; title: string }[] = [
  { kind: 'today', title: '오늘의 루틴' },
  { kind: 'week', title: '이번 주 달성' },
  { kind: 'month', title: '이번 달 달성' },
  { kind: 'year', title: '올해 달성' },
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
    <View style={styles.block}>
      <Text style={[styles.sectionTitle, { color: colors.label }]}>잠금화면·애플워치</Text>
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
 * 위젯 탭 — 위에서 표시할 루틴·완료 항목을 고르고, 아래에서 홈 화면에 올릴 수 있는
 * 위젯을 종류 × 크기별로 모두 미리 본다. (iOS 는 크기·기간을 홈 화면에서 고른다)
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
  const today = useMemo(() => fromDateKey(todayDateKey), [todayDateKey]);

  const [previewsReady, setPreviewsReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => startTransition(() => setPreviewsReady(true)), 250);
    return () => clearTimeout(timer);
  }, []);

  const dateLabel = `${today.getMonth() + 1}월 ${today.getDate()}일 ${WEEKDAY_SHORT[today.getDay()]}`;
  const todayIndex = weekdayIndex(today);

  const selectedIds = settings.selectedRoutineIds;
  const selectedCount =
    selectedIds === null
      ? routines.length
      : routines.filter((routine) => selectedIds.includes(routine.id)).length;

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
      showsVerticalScrollIndicator={false}
    >
      <ScreenHeader title="위젯" eyebrow={syncedAt ? `동기화 ${syncedAt}` : '동기화 준비 중'} />

      <View style={styles.block}>
        <View style={styles.rowBetween}>
          <Text style={[styles.sectionTitle, { color: colors.label }]}>위젯에 표시할 루틴</Text>
          <Text style={[styles.sectionHint, { color: colors.tertiaryLabel }]}>
            {selectedCount} / {routines.length}개
          </Text>
        </View>
        <View style={styles.chips}>
          {routines.map((routine) => {
            const active = selectedIds === null || selectedIds.includes(routine.id);
            return (
              <Pressable
                key={routine.id}
                onPress={() => onToggleRoutine(routine.id)}
                accessibilityRole="checkbox"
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
          {routines.length > 0 ? (
            <Pressable
              onPress={onSelectAllRoutines}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.chip,
                { backgroundColor: colors.fill, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Text style={[styles.chipText, { color: colors.secondaryLabel }]}>전체 선택</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={styles.rowBetween}>
        <Text style={[styles.sectionTitle, { color: colors.label }]}>완료한 항목 표시</Text>
        <Switch
          value={settings.showCompleted}
          onValueChange={(value) => onUpdateSettings({ showCompleted: value })}
          trackColor={{ false: colors.track, true: colors.tint }}
          thumbColor="#FFFFFF"
          ios_backgroundColor={colors.track}
        />
      </View>

      {isAndroidWidgetAvailable ? (
        <View style={styles.rowBetween}>
          <Text style={[styles.sectionTitle, { color: colors.label }]}>달성률 위젯 기간</Text>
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
      ) : null}

      <LiveActivityBlock routines={routines} />

      <View style={[styles.divider, { backgroundColor: colors.separator }]} />

      {/* 미리보기 위젯 묶음은 화면이 먼저 뜬 뒤 한 박자 늦게 그린다 (탭 전환 버벅임 방지) */}
      {previewsReady ? (
        <WidgetPreviews
          routines={routines}
          completions={completions}
          counts={counts}
          settings={settings}
          today={today}
          todayDateKey={todayDateKey}
          dateLabel={dateLabel}
          todayIndex={todayIndex}
          onToggleCompletion={onToggleCompletion}
        />
      ) : (
        <View style={styles.previewsPlaceholder} />
      )}
    </ScrollView>
  );
}

/** 종류·크기별 위젯 미리보기 묶음 — 무거운 위젯 집계를 여기서만 한다 */
const WidgetPreviews = memo(function WidgetPreviews({
  routines,
  completions,
  counts,
  settings,
  today,
  todayDateKey,
  dateLabel,
  todayIndex,
  onToggleCompletion,
}: {
  routines: Routine[];
  completions: CompletionLog;
  counts: CountLog | undefined;
  settings: WidgetScreenProps['settings'];
  today: Date;
  todayDateKey: string;
  dateLabel: string;
  todayIndex: number;
  onToggleCompletion: WidgetScreenProps['onToggleCompletion'];
}) {
  const { colors } = useTheme();
  // 미리보기는 크기마다 자르지 않고 전체 목록을 실어 미리보기가 들어가는 만큼 그린다
  const todayPayload = useMemo(
    () =>
      buildTodayWidgetPayload(routines, completions, { ...settings, todaySize: 'large' }, today),
    [routines, completions, settings, today],
  );
  const statsPayloads = useMemo(
    () =>
      Object.fromEntries(
        (['week', 'month', 'year'] as const).map((period) => [
          period,
          buildStatsWidgetPayload(
            routines,
            completions,
            { ...settings, statsSize: 'large', statsPeriod: period },
            today,
            counts,
          ),
        ]),
      ),
    [routines, completions, settings, today, counts],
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

  return (
    <>
      {KINDS.map(({ kind, title }) => (
        <View key={kind} style={styles.group}>
          <Text style={[styles.groupTitle, { color: colors.label }]}>{title}</Text>
          <KindCarousel
            renderPage={(size) => (
              <UnifiedWidgetPreview
                kind={kind}
                size={size}
                today={kind === 'today' ? todayPayload : undefined}
                stats={kind === 'today' ? undefined : statsPayloads[kind]}
                dateLabel={dateLabel}
                dailyOf={dailyOf}
                todayIndex={todayIndex}
                onToggle={onToggleCompletion}
              />
            )}
          />
        </View>
      ))}
    </>
  );
});

/** 한 종류의 위젯을 크기별로 가로로 넘겨 본다. 높이는 지금 보이는 크기에 맞춘다. */
function KindCarousel({ renderPage }: { renderPage: (size: PreviewSize) => ReactNode }) {
  const { colors } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const pageWidth = screenWidth - SCREEN_PADDING * 2;
  const [index, setIndex] = useState(0);
  /** 그린 적 있는 페이지 — 보이는 페이지와 바로 옆만 그리고, 넘길 때 늘린다 */
  const [mounted, setMounted] = useState<ReadonlySet<number>>(() => new Set([0, 1]));
  const reveal = (center: number) =>
    setMounted((current) => {
      if (current.has(center - 1) && current.has(center) && current.has(center + 1)) {
        return current;
      }
      const next = new Set(current);
      [center - 1, center, center + 1].forEach((i) => i >= 0 && next.add(i));
      return next;
    });
  const scale = Math.min(1, pageWidth / PREVIEW_DIMENSIONS.large.width);
  const pageHeight = (size: PreviewSize) => PREVIEW_DIMENSIONS[size].height * scale + LABEL_HEIGHT;

  const onEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(event.nativeEvent.contentOffset.x / pageWidth);
    reveal(next);
    if (next !== index) {
      LayoutAnimation.configureNext(LayoutAnimation.create(200, 'easeInEaseOut', 'scaleY'));
      setIndex(next);
    }
  };

  return (
    <View>
      <ScrollView
        horizontal
        pagingEnabled
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onEnd}
        onScrollBeginDrag={() => reveal(index)}
        style={{ width: pageWidth, height: pageHeight(SIZES[index]) }}
      >
        {SIZES.map((size, pageIndex) => {
          const { width, height } = PREVIEW_DIMENSIONS[size];
          return (
            <View key={size} style={{ width: pageWidth, alignItems: 'center' }}>
              <Text style={[styles.sizeLabel, { color: colors.tertiaryLabel }]}>
                {SIZE_LABEL[size]}
                {size === 'xl' ? ' · iOS 27' : ''}
              </Text>
              <View style={{ width: width * scale, height: height * scale }}>
                <View
                  style={{
                    position: 'absolute',
                    left: (width * scale - width) / 2,
                    top: (height * scale - height) / 2,
                    transform: [{ scale }],
                  }}
                >
                  {mounted.has(pageIndex) ? renderPage(size) : null}
                </View>
              </View>
            </View>
          );
        })}
      </ScrollView>
      <View style={styles.dots}>
        {SIZES.map((size, i) => (
          <View
            key={size}
            style={[styles.dot, { backgroundColor: i === index ? colors.label : colors.separator }]}
          />
        ))}
      </View>
    </View>
  );
}

const LABEL_HEIGHT = 20;

const styles = StyleSheet.create({
  previewsPlaceholder: {
    height: 600,
  },
  content: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 10,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingTop: 8,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -1.1,
  },
  sync: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  note: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 17,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 6,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  sectionHint: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  caption: {
    fontSize: 11,
    fontWeight: '500',
    lineHeight: 15,
  },
  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  controlLabel: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  control: {
    width: 168,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 4,
  },
  block: {
    gap: 8,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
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
  group: {
    gap: 12,
  },
  groupTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  preview: {
    gap: 6,
  },
  sizeLabel: {
    fontSize: 11,
    fontWeight: '600',
    height: LABEL_HEIGHT,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 5,
    marginTop: 8,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  hint: {
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 16,
    marginTop: 4,
  },
});

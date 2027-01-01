import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';

import { emojiFont } from '../constants/emojiFont';

import { routinePointColor } from '../constants/emojiPalette';
import type { CompletionLog, CountLog, EntryLog, Routine } from '../models/types';
import { countLabel, hasTarget, isTargetFailed, isRestDay } from '../utils/targets';
import { SCREEN_PADDING, useTheme } from '../theme';
import { addDays, fromDateKey, startOfWeek, toDateKey } from '../utils/date';
import { WeekStrip, type WeekStripDay } from '../components/WeekStrip';
import { completionKey, getDayProgress, isCompleted } from '../utils/week';
import { formatStreak, getRoutineStreakCached } from '../utils/streak';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { GlassSurface } from '../components/GlassSurface';
import { ScreenHeader, eyebrowTextStyle } from '../components/ScreenHeader';
import { RoutineRow } from '../components/RoutineRow';
import type { RoutineDraft } from '../hooks/useRoutineStore';
import { SortableRoutineList } from '../components/SortableRoutineList';
import { SortableRoutineGrid } from '../components/SortableRoutineGrid';
import { CARD_GAP, RoutineCard, cardWidthFor } from '../components/RoutineCard';
import type { RoutineLayout } from '../storage/appSettings';
import { usePagerSwipe } from '../hooks/usePageSwipe';

interface RoutineScreenProps {
  routines: Routine[];
  completions: CompletionLog;
  entries: EntryLog;
  /** 하루 목표 횟수 루틴의 그날 횟수 */
  counts?: CountLog;
  /** 지금 보고 있는 날짜 (`YYYY-MM-DD`) — 오늘이 아닌 과거일 수 있다 */
  dateKey: string;
  /** 오늘 (`YYYY-MM-DD`) */
  todayDateKey: string;
  /** 플로팅 탭바에 가리지 않도록 주는 아래 여백 */
  bottomPadding: number;
  onToggle: (routineId: string, dateKey: string) => void;
  onEdit: (routine: Routine) => void;
  /** 길게 눌렀을 때 — 그날의 메모·수치 기록 시트 */
  onOpenRecord: (routine: Routine, dateKey: string) => void;
  /** 순서 편집을 마쳤을 때 — 새 순서대로 저장하고 위젯까지 동기화한다 */
  onReorder: (orderedIds: string[]) => void;
  /** 좌상단 날짜를 눌렀을 때 — 달력 모달을 연다 */
  onOpenDatePicker: () => void;
  /** '오늘로' 뱃지를 눌렀을 때 */
  onJumpToToday: () => void;
  /** 스와이프로 하루 이동 (-1 = 전날, +1 = 다음날) */
  onShiftDate: (days: number) => void;
  /** 편집 모드에서 고른 루틴들을 한 번에 지운다 */
  onDeleteRoutines: (routineIds: string[]) => void;
  /** 첫 화면(루틴 없음)에서 추천 루틴을 바로 추가 */
  onAddSuggested: (drafts: RoutineDraft[]) => void;
  /** 보기 방식 — 카드(3열 그리드) | 리스트 (설정에서 고른다) */
  layout?: RoutineLayout;
}

/**
 * 루틴 화면 (예전 '오늘' 탭).
 *
 * - 위쪽 '이번 주' 띠: 요일 동그라미가 그날 달성률만큼 차오르고, 누르면 그 날로 간다.
 * - 날짜 범위(12월 7일 ~ 13일 ▾)를 누르면 달력에서 **과거 날짜**를 고를 수 있고,
 *   화면을 좌→우로 스와이프하면 전날, 우→좌로 스와이프하면 다음날로 간다 (오늘까지만).
 *   손가락을 따라 화면이 밀리고, 넘으면 새 날짜가 반대쪽에서 미끄러져 들어온다.
 *   오늘에서 미래로 밀면 고무줄처럼 조금만 따라오고 제자리로 돌아온다.
 * - 과거 날짜에서도 그 날의 체크를 켜고 끌 수 있다.
 * - 우상단 '편집'을 누르면 순서 편집 모드 — 각 줄의 ≡ 핸들을 잡아 위아래로 끌어
 *   자리를 바꾸고 '완료'를 누르면 저장된다 (저장되면 위젯 스냅샷도 자동으로 새로 만들어진다).
 */
/** 첫 화면에서 바로 넣을 수 있는 추천 루틴 */
const SUGGESTED_ROUTINES: RoutineDraft[] = [
  { emoji: '💧', title: '물 마시기', weeklyGoal: 7 },
  { emoji: '🧘', title: '아침 스트레칭 10분', weeklyGoal: 5 },
  { emoji: '📚', title: '책 20쪽 읽기', weeklyGoal: 5 },
  { emoji: '🚶', title: '30분 걷기', weeklyGoal: 4 },
];

/** 루틴은 만든 날부터 시작한다 — 그 전 날짜에는 보이지도, 세지도 않는다 */
function startedOn(routine: Routine, key: string): boolean {
  return !routine.createdAt || toDateKey(new Date(routine.createdAt)) <= key;
}

export function RoutineScreen({
  routines,
  completions,
  entries,
  counts,
  dateKey,
  todayDateKey,
  bottomPadding,
  onToggle,
  onEdit,
  onOpenRecord,
  onReorder,
  onOpenDatePicker,
  onJumpToToday,
  onShiftDate,
  onDeleteRoutines,
  onAddSuggested,
  layout = 'card',
}: RoutineScreenProps) {
  const isCard = layout === 'card';
  const { colors } = useTheme();
  const date = useMemo(() => fromDateKey(dateKey), [dateKey]);
  const isToday = dateKey === todayDateKey;

  /** 보고 있는 날짜에 이미 시작한 루틴 */
  const dayRoutines = useMemo(
    () => routines.filter((routine) => startedOn(routine, dateKey)),
    [routines, dateKey],
  );
  const dayProgress = useMemo(
    () => getDayProgress(dayRoutines, completions, dateKey),
    [dayRoutines, completions, dateKey],
  );
  // ── 모션: 모두 끝낸 순간 개수가 한 번 톡 튄다
  const counterPop = useRef(new Animated.Value(1)).current;
  const lastProgressRef = useRef({ dateKey, allDone: dayProgress.allDone });
  useEffect(() => {
    const last = lastProgressRef.current;
    lastProgressRef.current = { dateKey, allDone: dayProgress.allDone };
    if (dayProgress.allDone && !last.allDone && last.dateKey === dateKey) {
      counterPop.setValue(1);
      Animated.sequence([
        Animated.timing(counterPop, { toValue: 1.18, duration: 140, useNativeDriver: true }),
        Animated.spring(counterPop, {
          toValue: 1,
          useNativeDriver: true,
          speed: 16,
          bounciness: 10,
        }),
      ]).start();
    }
  }, [dayProgress.allDone, dateKey, counterPop]);

  /** 줄마다 연속 기록 (보고 있는 날짜 기준) */
  const streaks = useMemo(() => {
    const map = new Map<string, string | null>();
    for (const routine of routines) {
      map.set(routine.id, formatStreak(getRoutineStreakCached(routine, completions, date)));
    }
    return map;
  }, [routines, completions, date]);

  /**
   * 카드·줄마다 넘기는 누름 콜백 — 루틴·날짜가 그대로면 같은 함수를 넘겨
   * memo 로 감싼 카드가 다른 카드의 체크에 다시 그려지지 않게 한다.
   * 최신 onToggle·onOpenRecord 는 ref 로 읽는다.
   */
  const onToggleRef = useRef(onToggle);
  onToggleRef.current = onToggle;
  const onOpenRecordRef = useRef(onOpenRecord);
  onOpenRecordRef.current = onOpenRecord;
  const handlers = useMemo(() => {
    const map = new Map<string, { toggle: () => void; record: () => void }>();
    for (const routine of routines) {
      map.set(routine.id, {
        toggle: () => onToggleRef.current(routine.id, dateKey),
        record: () => onOpenRecordRef.current(routine, dateKey),
      });
    }
    return map;
  }, [routines, dateKey]);

  /** 그날 남긴 수치·메모를 이름 아래 한 줄로 */
  // 날짜를 받는 이유: 양옆 미리보기 화면도 가운데와 똑같은 글씨(연속 기록·횟수)를 그려야
  // 넘긴 뒤 글씨가 "새로 나타나는" 일이 없다.
  const failedOf = (routine: Routine, day: string = dateKey): boolean =>
    isTargetFailed(routine, counts?.[completionKey(day, routine.id)] ?? 0, day, todayDateKey);

  const restOf = (routine: Routine, day: string = dateKey): boolean =>
    isRestDay(routine, day) && !isCompleted(completions, day, routine.id);

  const subtitleOf = (routine: Routine, day: string = dateKey): string | null => {
    const key = completionKey(day, routine.id);
    if (restOf(routine, day) && !counts?.[key]) return '쉬는 날';
    const entry = entries[key];
    const parts: string[] = [];
    const counted = countLabel(routine, counts?.[key] ?? 0);
    if (counted) parts.push(counted);
    if (!entry) return parts.join(' · ') || null;
    if (entry.value !== undefined) parts.push(`${entry.value}${routine.unit ?? ''}`);
    if (entry.memo) parts.push(entry.memo.replace(/\s+/g, ' '));
    return parts.join(' · ') || null;
  };

  /** 카드 맨 아래 목표 줄 — 일반 루틴은 '매일'·'주 3회'(+ 그날 수치·메모), 쉬는 날은 '쉬는 날' */
  const goalOf = (routine: Routine, day: string = dateKey): string | null => {
    const key = completionKey(day, routine.id);
    if (restOf(routine, day) && !counts?.[key]) return '쉬는 날';
    const rest = routine.restDays?.length ?? 0;
    const base =
      routine.weeklyGoal >= 7 ? (rest ? `주 ${7 - rest}회` : '매일') : `주 ${routine.weeklyGoal}회`;
    const entry = entries[key];
    const parts = [base];
    if (entry?.value !== undefined) parts.push(`${entry.value}${routine.unit ?? ''}`);
    if (entry?.memo) parts.push(entry.memo.replace(/\s+/g, ' '));
    return parts.join(' · ');
  };

  /** 카드 맨 아래 칸 막대 — 하루 목표 횟수 루틴만 */
  const progressOf = (routine: Routine, day: string = dateKey) => {
    if (!hasTarget(routine)) return null;
    const count = counts?.[completionKey(day, routine.id)] ?? 0;
    if (restOf(routine, day) && !count) return null;
    return {
      count,
      target: routine.dailyTarget ?? 1,
      mode: routine.targetMode === 'atMost' ? ('atMost' as const) : ('atLeast' as const),
    };
  };

  // ── 이번 주 띠: 보고 있는 날짜가 속한 주 (월~일)
  const onShiftDateRef = useRef(onShiftDate);
  onShiftDateRef.current = onShiftDate;
  const weekStart = useMemo(() => startOfWeek(date), [date]);
  /** 루틴마다 시작한 날 — 만들기 전 날은 분모에서 뺀다 */
  /** [지난주, 이번 주, 다음 주] — 띠를 밀 때 옆 주가 바로 보이도록 미리 계산해 둔다 */
  const weeks = useMemo<[WeekStripDay[], WeekStripDay[], WeekStripDay[]]>(() => {
    const build = (offset: number) => {
      const list: WeekStripDay[] = [];
      for (let i = 0; i < 7; i += 1) {
        const day = addDays(weekStart, offset * 7 + i);
        const key = toDateKey(day);
        // 아래 'N / M' 숫자와 같은 기준 — 그날 이미 시작한 루틴만 센다
        const active = routines.filter((routine) => startedOn(routine, key));
        const ratio = key > todayDateKey ? 0 : getDayProgress(active, completions, key).ratio;
        list.push({ key, day: day.getDate(), ratio });
      }
      return list;
    };
    return [build(-1), build(0), build(1)];
  }, [weekStart, routines, completions, todayDateKey]);
  const canGoNextWeek = toDateKey(addDays(weekStart, 7)) <= todayDateKey;
  const swipeWeek = useCallback((direction: -1 | 1) => {
    onShiftDateRef.current(direction * 7);
  }, []);
  /** 손가락이 위쪽 주간 띠에 닿아 있는지 — 그 밀기는 아래 하루 넘김이 잡지 않는다 */
  const stripTouchRef = useRef(false);
  const weekTitle = useMemo(() => {
    const weeksAgo = Math.round(
      (startOfWeek(fromDateKey(todayDateKey)).getTime() - weekStart.getTime()) /
        (7 * 24 * 60 * 60 * 1000),
    );
    if (weeksAgo <= 0) return '이번 주';
    if (weeksAgo === 1) return '지난주';
    return `${weeksAgo}주 전`;
  }, [todayDateKey, weekStart]);
  const weekRangeLabel = useMemo(() => {
    const end = addDays(weekStart, 6);
    const thisYear = fromDateKey(todayDateKey).getFullYear();
    const year = weekStart.getFullYear() !== thisYear ? `${weekStart.getFullYear()}년 ` : '';
    const endLabel =
      end.getMonth() === weekStart.getMonth()
        ? `${end.getDate()}일`
        : `${end.getMonth() + 1}월 ${end.getDate()}일`;
    return `${year}${weekStart.getMonth() + 1}월 ${weekStart.getDate()}일 ~ ${endLabel}`;
  }, [weekStart, todayDateKey]);
  const selectDay = useCallback(
    (key: string) => {
      if (key === dateKey || key > todayDateKey) return;
      const diff = Math.round(
        (fromDateKey(key).getTime() - fromDateKey(dateKey).getTime()) / (24 * 60 * 60 * 1000),
      );
      if (diff !== 0) onShiftDateRef.current(diff);
    },
    [dateKey, todayDateKey],
  );

  /** 순서 편집 모드인지 */
  const [isEditing, setEditing] = useState(false);
  /** 편집 중인 순서 (루틴 id 배열). '완료'를 눌러야 실제로 저장된다. */
  const [draftOrder, setDraftOrder] = useState<string[] | null>(null);
  /** 드래그 중인지 — 그동안은 좌우 날짜 넘김을 잠근다 */
  const [isDragging, setDragging] = useState(false);
  /** 좌우로 날짜를 넘기는 중인지 — 그동안은 세로 스크롤을 잠가 화면이 대각선으로 흔들리지 않게 */
  const [isPaging, setPaging] = useState(false);
  /** 맨 위인지 — 맨 위에서는 아래로 당겨도 늘어나지 않게(바운스는 아래쪽만) */
  const [atTop, setAtTop] = useState(true);
  const atTopRef = useRef(true);

  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrollOffsetRef = useRef(0);

  /** 양옆 미리보기 화면을 지금 화면과 같은 높이로 맞추기 위한 스크롤 위치 */
  const [previewOffset, setPreviewOffset] = useState(0);

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = event.nativeEvent.contentOffset.y;
    scrollOffsetRef.current = y;
    const top = y <= 1;
    if (top !== atTopRef.current) {
      atTopRef.current = top;
      setAtTop(top);
    }
  };
  const syncPreviewOffset = () => setPreviewOffset(Math.max(0, scrollOffsetRef.current));

  /** 드래그 중 가장자리 자동 스크롤 */
  const scrollBy = useCallback((dy: number) => {
    const next = Math.max(0, scrollOffsetRef.current + dy);
    scrollRef.current?.scrollTo({ y: next, animated: false });
    scrollOffsetRef.current = next;
  }, []);

  /** 편집 모드에서 삭제하려고 고른 루틴 id */
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  const startEditing = () => {
    setDraftOrder(routines.map((routine) => routine.id));
    setSelectedIds(new Set());
    setEditing(true);
  };

  const finishEditing = () => {
    if (draftOrder) onReorder(draftOrder);
    setEditing(false);
    setDraftOrder(null);
    setSelectedIds(new Set());
  };

  const cancelEditing = () => {
    setEditing(false);
    setDraftOrder(null);
    setSelectedIds(new Set());
  };

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  /** 고른 루틴 일괄 삭제 — 기록도 함께 지워지므로 앱 안 확인 창을 한 번 띄운다 */
  const [confirmVisible, setConfirmVisible] = useState(false);
  const deleteSelected = () => {
    if (selectedIds.size === 0) return;
    setConfirmVisible(true);
  };
  const confirmDelete = () => {
    const ids = Array.from(selectedIds);
    setConfirmVisible(false);
    onDeleteRoutines(ids);
    const removed = new Set(ids);
    setDraftOrder((current) => (current ? current.filter((id) => !removed.has(id)) : current));
    setSelectedIds(new Set());
  };

  /** 화면에 그릴 순서 — 편집 중이면 임시 순서, 아니면 저장된 순서 */
  const orderedRoutines = useMemo(() => {
    if (!isEditing) return dayRoutines;
    if (!draftOrder) return routines;
    const byId = new Map(routines.map((routine) => [routine.id, routine]));
    const ordered: Routine[] = [];
    for (const id of draftOrder) {
      const routine = byId.get(id);
      if (routine) {
        byId.delete(id);
        ordered.push(routine);
      }
    }
    // 편집 중에 새로 추가된 루틴은 맨 뒤에 붙인다.
    for (const routine of byId.values()) ordered.push(routine);
    return ordered;
  }, [isEditing, draftOrder, routines, dayRoutines]);

  // 좌우 스와이프로 날짜 이동 — 세로 스크롤·체크 터치·드래그와 겹치지 않게 처리한다.
  const shiftDate = useCallback(
    (direction: -1 | 1) => {
      // 손가락이 오른쪽으로 = 전날, 왼쪽으로 = 다음날
      if (direction === 1 && isToday) return;
      onShiftDate(direction);
    },
    [isToday, onShiftDate],
  );

  const { translateX, panHandlers, settle, pageWidth } = usePagerSwipe({
    onSwipe: shiftDate,
    canGoNext: !isToday,
    enabled: !isEditing && !isDragging,
    shouldIgnore: () => stripTouchRef.current,
    onActiveChange: setPaging,
  });

  /** 카드 방식에서 카드 한 장의 폭 (화면 폭 − 좌우 여백을 3등분) */
  const cardWidth = cardWidthFor(pageWidth - SCREEN_PADDING * 2);

  /**
   * 띠를 가운데로 되돌리는 일(네이티브 애니메이션 값)과 새 날짜 화면이 그려지는 일(React)은
   * 같은 프레임에 맞춰지지 않는다. 되돌리기가 한 프레임 먼저 오면 옛 날짜 화면이 잠깐 비쳤다
   * (전날 체크가 반짝였다 사라지던 현상).
   * 그래서 날짜가 바뀐 직후에는 양옆 미리보기도 새 날짜로 그려 두고 — 어느 쪽이 먼저 와도
   * 화면엔 새 날짜만 보인다 — 띠를 되돌린 뒤 잠시 후에 양옆을 원래 날짜로 돌린다.
   */
  const [settledKey, setSettledKey] = useState(dateKey);
  const previewsLocked = settledKey !== dateKey;
  useLayoutEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const frame = requestAnimationFrame(() => {
      settle();
      timer = setTimeout(() => setSettledKey(dateKey), 80);
    });
    return () => {
      cancelAnimationFrame(frame);
      if (timer) clearTimeout(timer);
    };
  }, [dateKey, settle]);

  const prevDateKey = useMemo(() => toDateKey(addDays(date, -1)), [date]);
  const nextDateKey = useMemo(
    () => (isToday ? null : toDateKey(addDays(date, 1))),
    [date, isToday],
  );

  /** 미리보기 날짜별 연속 기록 — 보고 있는 날짜는 위에서 계산한 것을 그대로 쓴다 */
  const streaksFor = (previewKey: string): Map<string, string | null> => {
    if (previewKey === dateKey) return streaks;
    const day = fromDateKey(previewKey);
    const map = new Map<string, string | null>();
    for (const routine of routines) {
      map.set(routine.id, formatStreak(getRoutineStreakCached(routine, completions, day)));
    }
    return map;
  };
  const prevStreaks = useMemo(
    () => streaksFor(prevDateKey),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [routines, completions, prevDateKey],
  );
  const nextStreaks = useMemo(
    () => (nextDateKey ? streaksFor(nextDateKey) : streaks),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [routines, completions, nextDateKey, streaks],
  );

  /** 양옆에 미리 그려 두는 이전·다음 날짜 화면 (터치는 받지 않는다) */
  const renderPreview = (previewKey: string) => {
    const previewStreaks =
      previewKey === dateKey
        ? streaks
        : previewKey === prevDateKey
          ? prevStreaks
          : previewKey === nextDateKey
            ? nextStreaks
            : streaksFor(previewKey);
    return (
      <View pointerEvents="none" style={[styles.previewPage, { width: pageWidth }]}>
        <View style={[styles.content, { marginTop: -previewOffset }]}>
          {isCard ? (
            <View style={styles.grid}>
              {routines
                .filter((routine) => startedOn(routine, previewKey))
                .map((routine) => (
                  <RoutineCard
                    key={`${previewKey}:${routine.id}`}
                    routine={routine}
                    resting={restOf(routine, previewKey)}
                    completed={isCompleted(completions, previewKey, routine.id)}
                    color={routinePointColor(routine)}
                    width={cardWidth}
                    onToggle={noop}
                    onEdit={noop}
                    goal={goalOf(routine, previewKey)}
                    progress={progressOf(routine, previewKey)}
                    failed={failedOf(routine, previewKey)}
                    streak={failedOf(routine, previewKey) ? null : previewStreaks.get(routine.id)}
                  />
                ))}
            </View>
          ) : (
            <View style={styles.list}>
              {routines
                .filter((routine) => startedOn(routine, previewKey))
                .map((routine, index) => (
                  <RoutineRow
                    key={`${previewKey}:${routine.id}`}
                    routine={routine}
                    resting={restOf(routine, previewKey)}
                    completed={isCompleted(completions, previewKey, routine.id)}
                    color={routinePointColor(routine)}
                    isFirst={index === 0}
                    onToggle={noop}
                    onEdit={noop}
                    subtitle={subtitleOf(routine, previewKey)}
                    failed={failedOf(routine, previewKey)}
                    streak={failedOf(routine, previewKey) ? null : previewStreaks.get(routine.id)}
                  />
                ))}
            </View>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.root} {...panHandlers}>
      {/* 상단 이번 주 띠·편집 버튼은 고정 — 날짜를 넘기면 고른 동그라미만 바뀐다 */}
      <View style={styles.fixedHeader}>
        <ScreenHeader
          title={weekTitle}
          eyebrow={
            <Pressable
              onPress={onOpenDatePicker}
              accessibilityRole="button"
              accessibilityLabel={`${weekRangeLabel}, 날짜 선택`}
              accessibilityHint="달력에서 과거 날짜를 고를 수 있습니다."
              hitSlop={8}
              style={({ pressed }) => [styles.rangeButton, { opacity: pressed ? 0.5 : 1 }]}
            >
              <Text style={[styles.range, { color: colors.secondaryLabel }]}>{weekRangeLabel}</Text>
              <Text style={[styles.chevron, { color: colors.tertiaryLabel }]}>▾</Text>
            </Pressable>
          }
          titleAccessory={
            isToday ? null : (
              <Pressable
                onPress={onJumpToToday}
                accessibilityRole="button"
                accessibilityLabel="오늘로 돌아가기"
                hitSlop={8}
                style={({ pressed }) => [
                  styles.todayBadge,
                  { backgroundColor: colors.tintSoft, opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <Text style={[styles.todayBadgeText, { color: colors.tint }]}>오늘로</Text>
              </Pressable>
            )
          }
          right={
            <>
              {dayRoutines.length > 0 ? (
                <Animated.Text
                  style={[
                    styles.counter,
                    { color: colors.tertiaryLabel, transform: [{ scale: counterPop }] },
                  ]}
                >
                  <Text style={{ color: colors.label, fontWeight: '700' }}>
                    {dayProgress.completed}
                  </Text>
                  {' / '}
                  {dayProgress.total}
                </Animated.Text>
              ) : null}
              <View style={styles.headerButtons}>
                {isEditing ? (
                  <Pressable
                    onPress={deleteSelected}
                    disabled={selectedIds.size === 0}
                    accessibilityRole="button"
                    accessibilityLabel={`선택한 루틴 ${selectedIds.size}개 삭제`}
                    hitSlop={8}
                    style={({ pressed }) => ({
                      opacity: selectedIds.size === 0 ? 0.4 : 1,
                      transform: [{ scale: pressed ? 0.94 : 1 }],
                    })}
                  >
                    <GlassSurface interactive tint={colors.danger} style={styles.editButton}>
                      <Text style={[styles.editButtonText, { color: '#FFFFFF' }]}>
                        {selectedIds.size > 0 ? `삭제 ${selectedIds.size}` : '삭제'}
                      </Text>
                    </GlassSurface>
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={isEditing ? finishEditing : startEditing}
                  accessibilityRole="button"
                  accessibilityLabel={isEditing ? '순서 편집 완료' : '순서 편집'}
                  hitSlop={8}
                  style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.94 : 1 }] })}
                >
                  <GlassSurface
                    interactive
                    tint={isEditing ? colors.tint : undefined}
                    style={styles.editButton}
                  >
                    <Text
                      style={[
                        styles.editButtonText,
                        { color: isEditing ? colors.onTint : colors.label },
                      ]}
                    >
                      {isEditing ? '완료' : '편집'}
                    </Text>
                  </GlassSurface>
                </Pressable>
              </View>
            </>
          }
        />

        <View
          style={styles.weekStrip}
          onTouchStart={() => {
            stripTouchRef.current = true;
          }}
          onTouchEnd={() => {
            stripTouchRef.current = false;
          }}
          onTouchCancel={() => {
            stripTouchRef.current = false;
          }}
        >
          <WeekStrip
            weeks={weeks}
            selectedKey={dateKey}
            todayKey={todayDateKey}
            onSelect={selectDay}
            onSwipeWeek={swipeWeek}
            canGoNext={canGoNextWeek}
            enabled={!isEditing}
          />
        </View>
      </View>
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
          {renderPreview(previewsLocked ? dateKey : prevDateKey)}
          <View style={{ width: pageWidth }}>
            <ScrollView
              ref={scrollRef}
              onScrollEndDrag={syncPreviewOffset}
              onMomentumScrollEnd={syncPreviewOffset}
              onScroll={handleScroll}
              scrollEventThrottle={16}
              scrollEnabled={!isDragging && !isPaging}
              bounces={!atTop}
              overScrollMode={atTop ? 'never' : 'always'}
              contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
              showsVerticalScrollIndicator={false}
            >
              {routines.length === 0 ? (
                <View style={styles.empty}>
                  <Text style={[styles.emptyTitle, { color: colors.label }]}>
                    첫 루틴을 만들어 볼까요?
                  </Text>
                  <Text style={[styles.emptyBody, { color: colors.secondaryLabel }]}>
                    오른쪽 아래 + 버튼으로 직접 만들거나, 아래 추천을 눌러 바로 시작하세요.
                  </Text>
                  <View style={styles.suggestions}>
                    {SUGGESTED_ROUTINES.map((draft) => (
                      <Pressable
                        key={draft.title}
                        onPress={() => onAddSuggested([draft])}
                        accessibilityRole="button"
                        accessibilityLabel={`${draft.title} 추가`}
                        style={({ pressed }) => [
                          styles.suggestion,
                          { backgroundColor: colors.fill, opacity: pressed ? 0.7 : 1 },
                        ]}
                      >
                        <Text style={[styles.suggestionEmoji, emojiFont()]}>{draft.emoji}</Text>
                        <Text style={[styles.suggestionTitle, { color: colors.label }]}>
                          {draft.title}
                        </Text>
                        <Text style={[styles.suggestionPlus, { color: colors.tint }]}>+</Text>
                      </Pressable>
                    ))}
                  </View>
                  <Pressable
                    onPress={() => onAddSuggested(SUGGESTED_ROUTINES)}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.suggestAll,
                      { backgroundColor: colors.label, opacity: pressed ? 0.75 : 1 },
                    ]}
                  >
                    <Text style={[styles.suggestAllText, { color: colors.background }]}>
                      추천 {SUGGESTED_ROUTINES.length}개 한 번에 추가
                    </Text>
                  </Pressable>
                </View>
              ) : isEditing && isCard ? (
                <SortableRoutineGrid
                  routines={orderedRoutines}
                  cardWidth={cardWidth}
                  onOrderChange={(ids) => setDraftOrder(ids)}
                  onDragActiveChange={setDragging}
                  getScrollOffset={() => scrollOffsetRef.current}
                  onScrollBy={scrollBy}
                  selectedIds={selectedIds}
                  onToggleSelect={toggleSelect}
                />
              ) : isEditing ? (
                <SortableRoutineList
                  routines={orderedRoutines}
                  onOrderChange={(ids) => setDraftOrder(ids)}
                  onDragActiveChange={setDragging}
                  getScrollOffset={() => scrollOffsetRef.current}
                  onScrollBy={scrollBy}
                  selectedIds={selectedIds}
                  onToggleSelect={toggleSelect}
                />
              ) : isCard ? (
                <View style={styles.grid}>
                  {orderedRoutines.map((routine) => (
                    <RoutineCard
                      // 날짜마다 새로 그린다 — 같은 카드를 재사용하면 전날 체크가 잠깐 남았다 사라졌다
                      key={`${dateKey}:${routine.id}`}
                      resting={restOf(routine)}
                      routine={routine}
                      completed={isCompleted(completions, dateKey, routine.id)}
                      color={routinePointColor(routine)}
                      width={cardWidth}
                      onToggle={handlers.get(routine.id)?.toggle ?? noop}
                      onEdit={handlers.get(routine.id)?.record ?? noop}
                      goal={goalOf(routine)}
                      progress={progressOf(routine)}
                      failed={failedOf(routine)}
                      streak={failedOf(routine) ? null : streaks.get(routine.id)}
                    />
                  ))}
                </View>
              ) : (
                <View style={styles.list}>
                  {orderedRoutines.map((routine, index) => (
                    <RoutineRow
                      key={`${dateKey}:${routine.id}`}
                      resting={restOf(routine)}
                      routine={routine}
                      completed={isCompleted(completions, dateKey, routine.id)}
                      color={routinePointColor(routine)}
                      isFirst={index === 0}
                      onToggle={handlers.get(routine.id)?.toggle ?? noop}
                      onEdit={handlers.get(routine.id)?.record ?? noop}
                      subtitle={subtitleOf(routine)}
                      failed={failedOf(routine)}
                      streak={failedOf(routine) ? null : streaks.get(routine.id)}
                    />
                  ))}
                </View>
              )}

              {routines.length > 0 ? (
                <Text style={[styles.hint, { color: colors.tertiaryLabel }]}>
                  {isEditing
                    ? isCard
                      ? '카드를 톡 눌러 골라 삭제하고, 누른 채 끌어 자리를 바꾼 뒤 완료를 누르면 위젯에도 반영돼요'
                      : '왼쪽 동그라미로 골라 삭제하고, 오른쪽 ≡ 를 끌어 순서를 바꾼 뒤 완료를 누르면 위젯에도 반영돼요'
                    : isToday
                      ? '길게 누르면 메모·수치를 남기거나 수정해요 · 좌우로 밀면 날짜가 바뀌어요'
                      : '과거 기록을 보고 있어요 · 체크를 누르면 그 날 기록이 바뀌어요'}
                </Text>
              ) : null}

              {isEditing ? (
                <Pressable
                  onPress={cancelEditing}
                  accessibilityRole="button"
                  accessibilityLabel="편집 취소"
                  style={({ pressed }) => [styles.cancelButton, { opacity: pressed ? 0.55 : 1 }]}
                >
                  <Text style={[styles.cancelText, { color: colors.secondaryLabel }]}>
                    되돌리기
                  </Text>
                </Pressable>
              ) : null}
            </ScrollView>
          </View>
          {previewsLocked ? (
            renderPreview(dateKey)
          ) : nextDateKey ? (
            renderPreview(nextDateKey)
          ) : (
            <View style={{ width: pageWidth }} />
          )}
        </Animated.View>
      </View>
      <ConfirmDialog
        visible={confirmVisible}
        title={`루틴 ${selectedIds.size}개를 삭제할까요?`}
        message="지금까지의 체크 기록도 함께 지워져요. 삭제 직후에는 실행 취소할 수 있어요."
        confirmLabel="삭제"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setConfirmVisible(false)}
      />
    </View>
  );
}

function noop() {
  /* 미리보기 화면은 누를 수 없다 */
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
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
  content: {
    paddingHorizontal: SCREEN_PADDING,
  },
  fixedHeader: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 10,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 30,
    paddingTop: 6,
  },
  rangeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  range: eyebrowTextStyle,
  header: {
    paddingTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  titleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -1,
    marginLeft: -1,
  },
  weekStrip: {
    paddingTop: 14,
    paddingBottom: 12,
  },
  chevron: {
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 2,
  },
  todayBadge: {
    paddingHorizontal: 9,
    height: 24,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  headerRight: {
    alignItems: 'flex-end',
    gap: 8,
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  editButton: {
    paddingHorizontal: 16,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editButtonText: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  counter: {
    fontSize: 15,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  list: {
    marginTop: 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: CARD_GAP,
    marginTop: 8,
  },
  suggestions: {
    alignSelf: 'stretch',
    gap: 8,
    marginTop: 18,
  },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderRadius: 16,
    paddingHorizontal: 16,
    gap: 12,
  },
  suggestionEmoji: {
    fontSize: 18,
  },
  suggestionTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  suggestionPlus: {
    fontSize: 22,
    fontWeight: '500',
  },
  suggestAll: {
    alignSelf: 'stretch',
    height: 50,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  suggestAllText: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  empty: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  emptyBody: {
    fontSize: 13.5,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 20,
  },
  hint: {
    fontSize: 11.5,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 22,
    lineHeight: 16,
  },
  cancelButton: {
    alignSelf: 'center',
    paddingVertical: 14,
    paddingHorizontal: 18,
  },
  cancelText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
});

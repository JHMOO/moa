import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  LayoutAnimation,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { emojiFont } from '../constants/emojiFont';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { withAlpha } from '../constants/emojiPalette';
import { EMOJI_CHOICES } from '../constants/routines';
import type { RoutineDraft } from '../hooks/useRoutineStore';
import { ConfirmDialog } from './ConfirmDialog';
import type { HealthLink, HealthMetric, HealthWrite, Routine, TargetMode } from '../models/types';
import { SCREEN_PADDING, useTheme, type ThemeColors } from '../theme';
import { suggestEmojis } from '../utils/emoji';
import { lastEmoji } from '../utils/emojiText';
import {
  HEALTH_METRICS,
  healthMetricInfo,
  isHealthUsable,
  requestHealthAccessDetail,
} from '../storage/health';
import { requestHealthWriteAccessDetail } from '../storage/healthWrite';
import { SegmentedControl, type Segment } from './SegmentedControl';
import { ensureReminderPermission, formatReminderTime } from '../storage/reminders';
import {
  DEFAULT_WATER_ML,
  MAX_DAILY_TARGET,
  MIN_DAILY_TARGET,
  WATER_MAX_ML,
  WATER_MIN_ML,
  WATER_PRESETS_ML,
  WATER_STEP_ML,
  WEEKDAY_ORDER,
  clampDailyTarget,
  clampWaterMl,
  defaultDailyTarget,
  maxWeeklyGoal,
  moreSummary,
  repeatModeOf,
  repeatSummary,
  shouldExpandMore,
  targetSummary,
  toggleRestDay,
  weeklyGoalForMode,
  type RepeatMode,
} from '../utils/routineOptions';

interface AddRoutineSheetProps {
  visible: boolean;
  /** 수정 중이면 그 루틴, 새로 만들 때는 null */
  editing: Routine | null;
  onClose: () => void;
  /** 저장 — 누르면 바로 저장되고 시트가 닫힌다 (호출부가 add/update를 고른다) */
  onSave: (draft: RoutineDraft) => void;
  onDelete: (routineId: string) => void;
}

const DEFAULT_EMOJI = '💧';
const EMOJI_CELL = 36;
const EMOJI_GAP = 5;
/** 자주 쓰는 이모지 한 줄 칸 수 */
const EMOJI_COLUMNS = 8;
const DEFAULT_GOAL = 7;
const DEFAULT_REMINDER = '08:00';
const REMINDER_PRESETS = ['07:00', '12:30', '21:00'];
const UNIT_PRESETS = ['잔', '쪽', '분', '회', 'km'];

const REPEAT_SEGMENTS = [
  { key: 'daily', label: '매일' },
  { key: 'weekly', label: '주 N회' },
] as const satisfies ReadonlyArray<Segment<RepeatMode>>;
const TARGET_KIND_SEGMENTS = [
  { key: 'once', label: '한 번 체크' },
  { key: 'count', label: '횟수 세기' },
] as const satisfies ReadonlyArray<Segment<'once' | 'count'>>;
const TARGET_MODE_SEGMENTS = [
  { key: 'atLeast', label: '이상' },
  { key: 'atMost', label: '이하' },
] as const satisfies ReadonlyArray<Segment<TargetMode>>;

type Section = 'repeat' | 'target';

/** `HH:MM` 에 분을 더한다 (하루를 넘으면 돌아온다) */
function shiftTime(time: string, minutes: number): string {
  const [hour, minute] = time.split(':').map(Number);
  const total = (((hour * 60 + minute + minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/** 펼치고 접을 때 — 짧고 조용하게 (레이아웃 애니메이션만, Animated 값은 쓰지 않는다) */
function animateLayout() {
  LayoutAnimation.configureNext({
    duration: 200,
    create: { type: 'easeInEaseOut', property: 'opacity' },
    update: { type: 'easeInEaseOut' },
    delete: { type: 'easeInEaseOut', property: 'opacity' },
  });
}

/**
 * 루틴 추가/수정 시트 — 전체 화면 모달.
 *
 * 맨 위 취소 · 제목 · 저장, 그 아래 이모지 + 이름, 추천 이모지, 자주 쓰는 이모지.
 * 옵션은 iOS 설정처럼 묶은 목록 한 장이다: 반복 · 목표 · 알림, 나머지(건강 앱·수치 기록)는 '더 보기'.
 * 반복·목표 줄을 누르면 그 자리에서 펼쳐진다 (한 번에 하나만).
 *
 * - 이 컴포넌트는 열릴 때마다 **새로 마운트**된다(App이 `key`를 바꾼다).
 *   그래서 폼 값·제출 잠금이 이전 열림에서 남아 저장을 막는 일이 없다.
 * - 저장 버튼은 `disabled`로 잠그지 않는다. 이름이 비었을 때는 **눌리면 그 자리에서 안내 문구를 보여 주고**
 *   이름 칸으로 포커스를 준다.
 * - `keyboardShouldPersistTaps="always"` + 전체 화면 Modal — 키보드가 올라온 상태의 첫 탭도 먹힌다.
 * - 수정할 때 읽고 쓰는 필드는 예전과 같다 (weeklyGoal · restDays · dailyTarget · targetMode ·
 *   reminderTime · unit · health) + 새 선택 필드 healthWrite.
 */
export function AddRoutineSheet({
  visible,
  editing,
  onClose,
  onSave,
  onDelete,
}: AddRoutineSheetProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const [emoji, setEmoji] = useState(editing?.emoji ?? DEFAULT_EMOJI);
  /** 이모지 입력칸에 보이는 글자 — 이모지 한 덩어리만 유지된다 */
  const [emojiInput, setEmojiInput] = useState(editing?.emoji ?? DEFAULT_EMOJI);
  const [title, setTitle] = useState(editing?.title ?? '');
  const [weeklyGoal, setWeeklyGoal] = useState<number>(editing?.weeklyGoal ?? DEFAULT_GOAL);
  /** 사용자가 직접 이모지를 골랐는지 — 고른 뒤에는 자동 추천이 덮어쓰지 않는다. */
  const [emojiPickedByUser, setEmojiPickedByUser] = useState(editing !== null);
  const [reminderTime, setReminderTime] = useState<string | null>(editing?.reminderTime ?? null);
  const [reminderNote, setReminderNote] = useState<string | null>(null);
  const [unit, setUnit] = useState(editing?.unit ?? '');
  /** 자주 쓰는 이모지 — 처음엔 두 줄만, 펼치기 버튼으로 전부 */
  const [emojiExpanded, setEmojiExpanded] = useState(false);
  const [emojiGridWidth, setEmojiGridWidth] = useState(0);
  /**
   * 한 줄에 8칸 — 칸 크기를 재어 둔 폭에서 계산해, 왼쪽·오른쪽 끝이 아래 목록과 맞게 한다.
   * 칸은 정수 크기로 내리고 남는 폭은 칸 사이 간격으로 나눈다 (소수 오차로 줄바꿈되지 않게 살짝 뺀다).
   */
  const emojiCellSize =
    emojiGridWidth > 0
      ? Math.floor((emojiGridWidth - EMOJI_GAP * (EMOJI_COLUMNS - 1)) / EMOJI_COLUMNS)
      : EMOJI_CELL;
  const emojiColumnGap =
    emojiGridWidth > 0
      ? Math.max(0, (emojiGridWidth - emojiCellSize * EMOJI_COLUMNS) / (EMOJI_COLUMNS - 1) - 0.01)
      : EMOJI_GAP;
  const emojiTwoRows = EMOJI_COLUMNS * 2;
  const emojiCollapsible = EMOJI_CHOICES.length > emojiTwoRows;
  const visibleEmojis =
    !emojiCollapsible || emojiExpanded ? EMOJI_CHOICES : EMOJI_CHOICES.slice(0, emojiTwoRows - 1); // 마지막 칸은 펼치기 버튼
  const emojiCellBox = { width: emojiCellSize, height: emojiCellSize };
  /** 하루 목표 횟수 (null = 한 번 체크) */
  const [dailyTarget, setDailyTarget] = useState<number | null>(editing?.dailyTarget ?? null);
  const [targetMode, setTargetMode] = useState<TargetMode>(editing?.targetMode ?? 'atLeast');
  const [restDays, setRestDays] = useState<number[]>(editing?.restDays ?? []);
  // 건강 앱 권한이 실제로 있을 때만 보여 준다 (무료 서명 설치는 권한이 빠질 수 있다)
  const showHealth = useMemo(() => isHealthUsable(), []);
  const [health, setHealth] = useState<HealthLink | null>(editing?.health ?? null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const healthInfo = health ? healthMetricInfo(health.metric) : null;
  const [healthWrite, setHealthWrite] = useState<HealthWrite | null>(editing?.healthWrite ?? null);
  const [healthWriteError, setHealthWriteError] = useState<string | null>(null);
  /** 물 자동 완료(읽기)와 물 기록(쓰기)은 한 루틴에 같이 켜지 않는다 — 같은 물을 두 번 세지 않게 */
  const waterConflict = health?.metric === 'water';

  /** 지금 펼친 줄 (반복·목표 중 하나) */
  const [open, setOpen] = useState<Section | null>(null);
  /** 더 보기 — 수정할 때 건강 앱 연동·단위를 이미 쓰고 있으면 펼친 채로 */
  const [moreOpen, setMoreOpen] = useState(() => (editing ? shouldExpandMore(editing) : false));

  const toggleSection = (section: Section) => {
    Keyboard.dismiss();
    animateLayout();
    setOpen((current) => (current === section ? null : section));
  };
  const toggleMore = () => {
    Keyboard.dismiss();
    animateLayout();
    setMoreOpen((current) => !current);
  };

  const repeatMode = repeatModeOf(weeklyGoal);
  const weeklyMax = maxWeeklyGoal(restDays);

  const pickHealthMetric = (metric: HealthMetric | null) => {
    if (metric === null) {
      setHealth(null);
      return;
    }
    if (health?.metric === metric) return;
    setHealth({ metric, goal: healthMetricInfo(metric).defaultGoal });
    if (metric === 'water' && healthWrite) setHealthWrite(null);
    // 처음 연동할 때 건강 앱 읽기 권한을 묻고, 안 되면 이유를 보여 준다
    setHealthError(null);
    void requestHealthAccessDetail().then((result) => {
      if (result !== 'ok') setHealthError(result);
    });
  };
  const changeHealthGoal = (delta: number) => {
    if (!health || !healthInfo) return;
    setHealth({
      ...health,
      goal: Math.max(healthInfo.step, health.goal + delta * healthInfo.step),
    });
  };

  const toggleHealthWrite = (on: boolean) => {
    setHealthWriteError(null);
    if (!on) {
      setHealthWrite(null);
      return;
    }
    setHealthWrite({ type: 'water', amountMl: DEFAULT_WATER_ML });
    // 켤 때 한 번 건강 앱 쓰기 권한을 묻는다 (이미 답했으면 창 없이 끝난다)
    void requestHealthWriteAccessDetail().then((result) => {
      if (result === 'ok') return;
      setHealthWrite(null);
      setHealthWriteError(result);
    });
  };

  const toggleReminder = async (on: boolean) => {
    animateLayout();
    if (!on) {
      setReminderTime(null);
      setReminderNote(null);
      return;
    }
    setReminderTime((current) => current ?? DEFAULT_REMINDER);
    const granted = await ensureReminderPermission();
    if (!granted) {
      setReminderTime(null);
      setReminderNote('알림 권한이 꺼져 있어요. 휴대폰 설정 › 모아 › 알림에서 켜 주세요.');
    } else {
      setReminderNote(null);
    }
  };

  /** 저장을 누를 수 없는 이유를 이름 칸 아래 보여 준다 */
  const [error, setError] = useState<string | null>(null);

  const titleRef = useRef<ComponentRef<typeof TextInput>>(null);
  const savedRef = useRef(false);

  const suggestions = useMemo(() => suggestEmojis(title), [title]);

  // 이름을 입력하는 동안, 아직 직접 고르지 않았다면 1순위 추천을 자동 선택
  useEffect(() => {
    if (emojiPickedByUser) return;
    if (suggestions.length === 0) return;
    const next = suggestions[0];
    setEmoji(next);
    setEmojiInput(next);
  }, [suggestions, emojiPickedByUser]);

  const selectEmoji = (next: string) => {
    setEmojiPickedByUser(true);
    setEmoji(next);
    setEmojiInput(next);
  };

  /** 이모지 칸에 키보드로 들어온 글자에서 마지막 이모지 한 덩어리만 남긴다. */
  const changeEmojiInput = (value: string) => {
    const found = lastEmoji(value);
    if (found) {
      setEmojiPickedByUser(true);
      setEmoji(found);
      setEmojiInput(found);
      return;
    }
    // 이모지가 아닌 글자(한글·영문·공백)는 슬롯에 남기지 않는다.
    if (value.length === 0) {
      setEmojiInput('');
      return;
    }
    setEmojiInput(emoji);
  };

  const useSuggestionMode = () => {
    setEmojiPickedByUser(false);
    if (suggestions.length > 0) {
      setEmoji(suggestions[0]);
      setEmojiInput(suggestions[0]);
    }
  };

  const handleSave = () => {
    if (savedRef.current) return;
    const nextTitle = title.trim();
    if (!nextTitle) {
      setError('이름을 입력하면 저장할 수 있어요');
      titleRef.current?.focus();
      return;
    }
    savedRef.current = true;
    Keyboard.dismiss();
    try {
      onSave({
        title: nextTitle,
        emoji: emoji.trim() || DEFAULT_EMOJI,
        weeklyGoal,
        reminderTime,
        unit,
        dailyTarget,
        targetMode,
        restDays,
        // 연동 칸이 숨겨져 있으면 기존 연동 값은 건드리지 않는다
        ...(showHealth ? { health, healthWrite: waterConflict ? null : healthWrite } : {}),
      });
      onClose();
    } catch (cause) {
      // 저장에 실패하면 잠금을 풀어 다시 누를 수 있게 한다 (조용히 아무 일도 안 일어나지 않게).
      savedRef.current = false;
      setError('저장하지 못했어요. 다시 한 번 눌러 주세요.');
      console.warn('[routine] 저장에 실패했습니다.', cause);
    }
  };

  const [confirmVisible, setConfirmVisible] = useState(false);
  const handleDelete = () => {
    if (!editing) return;
    setConfirmVisible(true);
  };
  const confirmDelete = () => {
    if (!editing) return;
    setConfirmVisible(false);
    onDelete(editing.id);
    onClose();
  };

  const dangerSoft = withAlpha(colors.danger, 0.1);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={[styles.root, { backgroundColor: colors.background }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        {/* 헤더 — 취소 · 제목 · 저장 */}
        <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="취소"
            hitSlop={12}
            style={[styles.headerButton, styles.headerLeft]}
          >
            <Text style={[styles.headerButtonText, { color: colors.tint }]}>취소</Text>
          </Pressable>

          <Text style={[styles.headerTitle, { color: colors.label }]}>
            {editing ? '루틴 수정' : '새 루틴'}
          </Text>

          <Pressable
            onPress={handleSave}
            accessibilityRole="button"
            accessibilityLabel={editing ? '수정 저장' : '루틴 저장'}
            hitSlop={12}
            style={({ pressed }) => [
              styles.headerButton,
              styles.headerRight,
              { opacity: pressed ? 0.5 : 1 },
            ]}
          >
            <Text style={[styles.headerButtonText, styles.headerSave, { color: colors.tint }]}>
              저장
            </Text>
          </Pressable>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]}
          keyboardShouldPersistTaps="always"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
        >
          {/* 이름 — 왼쪽 이모지는 키보드로 직접 입력할 수 있는 칸 */}
          <View style={[styles.nameCard, { backgroundColor: colors.surface }]}>
            <TextInput
              value={emojiInput}
              onChangeText={changeEmojiInput}
              selectTextOnFocus
              maxLength={40}
              accessibilityLabel="루틴 이모지 직접 입력"
              accessibilityHint="아이폰 이모지 키보드로 어떤 이모지든 입력할 수 있어요."
              style={[
                styles.inputEmoji,
                { color: colors.label, backgroundColor: colors.fill },
                emojiFont(),
              ]}
            />
            <TextInput
              ref={titleRef}
              value={title}
              onChangeText={(next) => {
                setTitle(next);
                if (error) setError(null);
              }}
              placeholder="예: 영어 스피킹 10분"
              placeholderTextColor={colors.tertiaryLabel}
              maxLength={24}
              returnKeyType="done"
              autoCorrect={false}
              onSubmitEditing={() => Keyboard.dismiss()}
              style={[styles.input, { color: colors.label }]}
            />
            {title.length > 0 ? (
              <Pressable
                onPress={() => setTitle('')}
                accessibilityRole="button"
                accessibilityLabel="이름 지우기"
                hitSlop={10}
                style={styles.clearButtonArea}
              >
                <Ionicons name="close-circle" size={18} color={colors.tertiaryLabel} />
              </Pressable>
            ) : null}
          </View>
          {error ? (
            <Text
              style={[styles.errorText, { color: colors.danger }]}
              accessibilityLiveRegion="polite"
            >
              {error}
            </Text>
          ) : null}

          {/* 추천 이모지 — 이름에 맞는 게 있을 때만 한 줄 */}
          {suggestions.length > 0 ? (
            <View style={styles.suggestRow}>
              <Text style={[styles.suggestLabel, { color: colors.secondaryLabel }]}>추천</Text>
              {suggestions.map((candidate, index) => {
                const selected = candidate === emoji;
                return (
                  <Pressable
                    key={candidate}
                    onPress={() => selectEmoji(candidate)}
                    accessibilityRole="button"
                    accessibilityLabel={`추천 이모지 ${candidate}`}
                    accessibilityState={{ selected }}
                    style={[
                      styles.suggestChip,
                      {
                        backgroundColor: selected ? colors.tintSoft : colors.surface,
                        borderColor: selected ? colors.tint : 'transparent',
                      },
                    ]}
                  >
                    <Text style={[styles.suggestEmoji, emojiFont()]}>{candidate}</Text>
                    {index === 0 && !selected ? (
                      <View style={[styles.rankDot, { backgroundColor: colors.tint }]} />
                    ) : null}
                  </Pressable>
                );
              })}
              <View style={styles.flex} />
              {emojiPickedByUser ? (
                <Pressable onPress={useSuggestionMode} hitSlop={8} accessibilityRole="button">
                  <Text style={[styles.suggestAction, { color: colors.tint }]}>자동으로</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {/* 자주 쓰는 이모지 */}
          <View
            style={[styles.emojiGrid, { columnGap: emojiColumnGap }]}
            onLayout={(event) => setEmojiGridWidth(event.nativeEvent.layout.width)}
          >
            {visibleEmojis.map((choice) => {
              const selected = choice === emoji;
              return (
                <Pressable
                  key={choice}
                  onPress={() => selectEmoji(choice)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`이모지 ${choice}`}
                  style={[
                    styles.emojiCell,
                    emojiCellBox,
                    {
                      backgroundColor: selected ? colors.tintSoft : colors.surface,
                      borderColor: selected ? colors.tint : 'transparent',
                    },
                  ]}
                >
                  <Text style={[styles.emojiChoice, emojiFont()]}>{choice}</Text>
                </Pressable>
              );
            })}
            {emojiCollapsible ? (
              <Pressable
                onPress={() => setEmojiExpanded((current) => !current)}
                accessibilityRole="button"
                accessibilityLabel={emojiExpanded ? '이모지 접기' : '이모지 더 보기'}
                style={({ pressed }) => [
                  styles.emojiCell,
                  emojiCellBox,
                  {
                    backgroundColor: colors.surface,
                    borderColor: 'transparent',
                    opacity: pressed ? 0.6 : 1,
                  },
                ]}
              >
                <Ionicons
                  name={emojiExpanded ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color={colors.secondaryLabel}
                />
              </Pressable>
            ) : null}
          </View>

          {/* 반복 · 목표 · 알림 */}
          <View style={[styles.group, { backgroundColor: colors.surface }]}>
            <OptionRow
              label="반복"
              value={repeatSummary(weeklyGoal, restDays)}
              expanded={open === 'repeat'}
              onPress={() => toggleSection('repeat')}
              colors={colors}
            />
            {open === 'repeat' ? (
              <View style={styles.panel}>
                <SegmentedControl
                  segments={REPEAT_SEGMENTS}
                  value={repeatMode}
                  onChange={(mode) => setWeeklyGoal(weeklyGoalForMode(mode, weeklyGoal, restDays))}
                />
                {repeatMode === 'weekly' ? (
                  <View style={styles.panelRow}>
                    <Text style={[styles.panelLabel, { color: colors.label }]}>일주일에</Text>
                    <Stepper
                      value={`${weeklyGoal}회`}
                      canDecrease={weeklyGoal > 1}
                      canIncrease={weeklyGoal < weeklyMax}
                      onDecrease={() => setWeeklyGoal(Math.max(1, weeklyGoal - 1))}
                      onIncrease={() => setWeeklyGoal(Math.min(weeklyMax, weeklyGoal + 1))}
                      label="주간 횟수"
                      colors={colors}
                    />
                  </View>
                ) : null}
                <Text style={[styles.panelCaption, { color: colors.secondaryLabel }]}>
                  쉬는 요일
                </Text>
                <View style={styles.dayRow}>
                  {WEEKDAY_ORDER.map(({ day, label }) => {
                    const resting = restDays.includes(day);
                    return (
                      <Pressable
                        key={day}
                        onPress={() => {
                          const next = toggleRestDay(restDays, day, weeklyGoal);
                          setRestDays(next.restDays);
                          setWeeklyGoal(next.weeklyGoal);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`${label}요일 쉬기`}
                        accessibilityState={{ selected: resting }}
                        style={[
                          styles.dayCircle,
                          {
                            backgroundColor: resting ? dangerSoft : colors.fill,
                            borderColor: resting ? colors.danger : 'transparent',
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.dayText,
                            { color: resting ? colors.danger : colors.secondaryLabel },
                          ]}
                        >
                          {label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={[styles.hint, { color: colors.tertiaryLabel }]}>
                  쉬는 요일은 기록·연속·알림에서 빠져요.
                </Text>
              </View>
            ) : null}
            <Separator colors={colors} />
            <OptionRow
              label="목표"
              value={targetSummary(dailyTarget, targetMode)}
              expanded={open === 'target'}
              onPress={() => toggleSection('target')}
              colors={colors}
            />
            {open === 'target' ? (
              <View style={styles.panel}>
                <SegmentedControl
                  segments={TARGET_KIND_SEGMENTS}
                  value={dailyTarget === null ? 'once' : 'count'}
                  onChange={(kind) => {
                    if (kind === 'once') setDailyTarget(null);
                    else if (dailyTarget === null) setDailyTarget(defaultDailyTarget(targetMode));
                  }}
                />
                {dailyTarget !== null ? (
                  <View style={styles.panelRow}>
                    <Stepper
                      value={`${dailyTarget}회`}
                      large
                      canDecrease={dailyTarget > MIN_DAILY_TARGET}
                      canIncrease={dailyTarget < MAX_DAILY_TARGET}
                      onDecrease={() => setDailyTarget(clampDailyTarget(dailyTarget - 1))}
                      onIncrease={() => setDailyTarget(clampDailyTarget(dailyTarget + 1))}
                      label="하루 목표 횟수"
                      colors={colors}
                    />
                    <View style={styles.modeSegment}>
                      <SegmentedControl
                        segments={TARGET_MODE_SEGMENTS}
                        value={targetMode}
                        onChange={setTargetMode}
                        compact
                      />
                    </View>
                  </View>
                ) : null}
              </View>
            ) : null}
            <Separator colors={colors} />
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: colors.label }]}>알림</Text>
              <Switch
                value={reminderTime !== null}
                onValueChange={toggleReminder}
                accessibilityLabel="매일 알림"
                trackColor={{ true: colors.success, false: colors.fill }}
              />
            </View>
          </View>

          {reminderTime ? (
            <View style={[styles.group, styles.timeCard, { backgroundColor: colors.surface }]}>
              <View style={styles.timeRow}>
                <Pressable
                  onPress={() => setReminderTime(shiftTime(reminderTime, -10))}
                  accessibilityRole="button"
                  accessibilityLabel="10분 앞당기기"
                  hitSlop={6}
                  style={[styles.stepButton, { backgroundColor: colors.fill }]}
                >
                  <Ionicons name="remove" size={18} color={colors.label} />
                </Pressable>
                <Pressable
                  onPress={() => setReminderTime(shiftTime(reminderTime, 60))}
                  accessibilityRole="button"
                  accessibilityLabel="한 시간 늦추기"
                  accessibilityHint="누를 때마다 한 시간씩 늦춰요"
                  style={styles.timeValueArea}
                >
                  <Text style={[styles.timeValue, { color: colors.tint }]}>
                    {formatReminderTime(reminderTime)}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setReminderTime(shiftTime(reminderTime, 10))}
                  accessibilityRole="button"
                  accessibilityLabel="10분 늦추기"
                  hitSlop={6}
                  style={[styles.stepButton, { backgroundColor: colors.fill }]}
                >
                  <Ionicons name="add" size={18} color={colors.label} />
                </Pressable>
              </View>
              <View style={styles.chipRow}>
                {REMINDER_PRESETS.map((preset) => (
                  <Chip
                    key={preset}
                    label={formatReminderTime(preset)}
                    selected={preset === reminderTime}
                    onPress={() => setReminderTime(preset)}
                    colors={colors}
                  />
                ))}
                <View style={styles.flex} />
                <Text style={[styles.hint, { color: colors.tertiaryLabel }]}>
                  이미 했으면 안 울려요
                </Text>
              </View>
            </View>
          ) : reminderNote ? (
            <Text style={[styles.hint, styles.groupNote, { color: colors.danger }]}>
              {reminderNote}
            </Text>
          ) : null}

          {/* 더 보기 — 건강 앱 · 수치 기록 */}
          <View style={[styles.group, { backgroundColor: colors.surface }]}>
            <Pressable
              onPress={toggleMore}
              accessibilityRole="button"
              accessibilityState={{ expanded: moreOpen }}
              style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Text style={[styles.rowLabel, { color: colors.label }]}>더 보기</Text>
              <View style={styles.rowValueArea}>
                {!moreOpen ? (
                  <Text
                    numberOfLines={1}
                    style={[styles.rowValue, styles.moreValue, { color: colors.tertiaryLabel }]}
                  >
                    {moreSummary({
                      healthLabel: healthInfo?.label ?? null,
                      unit,
                      healthWrite,
                      healthUsable: showHealth,
                    })}
                  </Text>
                ) : null}
                <Ionicons
                  name={moreOpen ? 'chevron-up' : 'chevron-down'}
                  size={15}
                  color={colors.tertiaryLabel}
                />
              </View>
            </Pressable>
            {moreOpen ? (
              <View style={[styles.panel, styles.morePanel]}>
                {showHealth ? (
                  <>
                    <Text style={[styles.panelCaption, { color: colors.secondaryLabel }]}>
                      건강 앱으로 자동 완료
                    </Text>
                    <View style={styles.chipRow}>
                      {[null, ...HEALTH_METRICS].map((item) => {
                        const key = item?.key ?? null;
                        return (
                          <Chip
                            key={key ?? 'off'}
                            label={item ? `${item.label}` : '안 씀'}
                            selected={(health?.metric ?? null) === key}
                            onPress={() => pickHealthMetric(key)}
                            colors={colors}
                          />
                        );
                      })}
                    </View>
                    {health && healthInfo ? (
                      <View style={styles.panelRow}>
                        <Text style={[styles.panelLabel, { color: colors.label }]}>
                          오늘 합계가
                        </Text>
                        <Stepper
                          value={`${health.goal.toLocaleString('ko-KR')}${healthInfo.unit === '걸음' ? '보' : healthInfo.unit} 이상`}
                          canDecrease={health.goal > healthInfo.step}
                          canIncrease
                          onDecrease={() => changeHealthGoal(-1)}
                          onIncrease={() => changeHealthGoal(1)}
                          label="건강 목표"
                          colors={colors}
                        />
                      </View>
                    ) : null}
                    {healthError ? (
                      <Text style={[styles.hint, { color: colors.danger }]}>
                        건강 앱 연결 실패: {healthError}
                      </Text>
                    ) : null}

                    <View style={[styles.switchRow, { borderTopColor: colors.separator }]}>
                      <Text style={[styles.panelLabel, { color: colors.label }]}>
                        체크할 때 건강 앱에 물 기록
                      </Text>
                      <Switch
                        value={healthWrite !== null && !waterConflict}
                        onValueChange={toggleHealthWrite}
                        disabled={waterConflict}
                        accessibilityLabel="체크할 때 건강 앱에 물 기록"
                        trackColor={{ true: colors.success, false: colors.fill }}
                      />
                    </View>
                    {waterConflict ? (
                      <Text style={[styles.hint, { color: colors.tertiaryLabel }]}>
                        물 자동 완료와 함께 쓰면 같은 물을 두 번 세게 돼서 꺼 둬요.
                      </Text>
                    ) : healthWrite ? (
                      <>
                        <View style={styles.panelRow}>
                          <Text style={[styles.panelLabel, { color: colors.label }]}>한 번에</Text>
                          <Stepper
                            value={`${healthWrite.amountMl}mL`}
                            canDecrease={healthWrite.amountMl > WATER_MIN_ML}
                            canIncrease={healthWrite.amountMl < WATER_MAX_ML}
                            onDecrease={() =>
                              setHealthWrite({
                                ...healthWrite,
                                amountMl: clampWaterMl(healthWrite.amountMl - WATER_STEP_ML),
                              })
                            }
                            onIncrease={() =>
                              setHealthWrite({
                                ...healthWrite,
                                amountMl: clampWaterMl(healthWrite.amountMl + WATER_STEP_ML),
                              })
                            }
                            label="한 번에 기록할 물의 양"
                            colors={colors}
                          />
                        </View>
                        <View style={styles.chipRow}>
                          {WATER_PRESETS_ML.map((preset) => (
                            <Chip
                              key={preset}
                              label={`${preset}mL`}
                              selected={healthWrite.amountMl === preset}
                              onPress={() => setHealthWrite({ ...healthWrite, amountMl: preset })}
                              colors={colors}
                            />
                          ))}
                        </View>
                        <Text style={[styles.hint, { color: colors.tertiaryLabel }]}>
                          체크를 풀면 방금 쓴 기록도 지워요.
                        </Text>
                      </>
                    ) : null}
                    {healthWriteError ? (
                      <Text style={[styles.hint, { color: colors.danger }]}>
                        건강 앱에 쓸 수 없어요: {healthWriteError}
                      </Text>
                    ) : null}
                  </>
                ) : null}

                <Text
                  style={[
                    styles.panelCaption,
                    showHealth && styles.captionGap,
                    { color: colors.secondaryLabel },
                  ]}
                >
                  수치 기록 단위
                </Text>
                <View style={styles.chipRow}>
                  <Chip label="없음" selected={!unit} onPress={() => setUnit('')} colors={colors} />
                  {UNIT_PRESETS.map((preset) => (
                    <Chip
                      key={preset}
                      label={preset}
                      selected={preset === unit}
                      onPress={() => setUnit(preset === unit ? '' : preset)}
                      colors={colors}
                    />
                  ))}
                  <TextInput
                    value={UNIT_PRESETS.includes(unit) ? '' : unit}
                    onChangeText={(text) => setUnit(text.replace(/\s/g, '').slice(0, 6))}
                    placeholder="직접"
                    placeholderTextColor={colors.secondaryLabel}
                    maxLength={6}
                    accessibilityLabel="단위 직접 입력"
                    style={[
                      styles.chip,
                      styles.unitInput,
                      {
                        backgroundColor:
                          unit && !UNIT_PRESETS.includes(unit) ? colors.tint : colors.fill,
                        color: unit && !UNIT_PRESETS.includes(unit) ? colors.onTint : colors.label,
                      },
                    ]}
                  />
                </View>
              </View>
            ) : null}
          </View>

          {editing ? (
            <Pressable
              onPress={handleDelete}
              style={[styles.group, styles.deleteButton, { backgroundColor: colors.surface }]}
              accessibilityRole="button"
            >
              <Text style={[styles.deleteText, { color: colors.danger }]}>루틴 삭제</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
      <ConfirmDialog
        visible={confirmVisible}
        title="루틴을 삭제할까요?"
        message={editing ? `'${editing.title}'과 지금까지의 완료 기록이 함께 사라져요.` : undefined}
        confirmLabel="삭제"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setConfirmVisible(false)}
      />
    </Modal>
  );
}

/** 목록 한 줄 — 이름 · 값 · 펼침 화살표 */
function OptionRow({
  label,
  value,
  expanded,
  onPress,
  colors,
}: {
  label: string;
  value: string;
  expanded: boolean;
  onPress: () => void;
  colors: ThemeColors;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
      accessibilityState={{ expanded }}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
    >
      <Text style={[styles.rowLabel, { color: colors.label }]}>{label}</Text>
      <View style={styles.rowValueArea}>
        <Text
          numberOfLines={1}
          style={[styles.rowValue, { color: expanded ? colors.tint : colors.secondaryLabel }]}
        >
          {value}
        </Text>
        <Ionicons
          name={expanded ? 'chevron-up' : 'chevron-forward'}
          size={15}
          color={expanded ? colors.tint : colors.tertiaryLabel}
        />
      </View>
    </Pressable>
  );
}

function Separator({ colors }: { colors: ThemeColors }) {
  return <View style={[styles.separator, { backgroundColor: colors.separator }]} />;
}

/** − 값 + */
function Stepper({
  value,
  canDecrease,
  canIncrease,
  onDecrease,
  onIncrease,
  label,
  large = false,
  colors,
}: {
  value: string;
  canDecrease: boolean;
  canIncrease: boolean;
  onDecrease: () => void;
  onIncrease: () => void;
  label: string;
  large?: boolean;
  colors: ThemeColors;
}) {
  return (
    <View style={styles.stepper}>
      <Pressable
        onPress={onDecrease}
        disabled={!canDecrease}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={`${label} 줄이기`}
        style={({ pressed }) => [
          styles.stepButton,
          { backgroundColor: colors.fill, opacity: !canDecrease ? 0.35 : pressed ? 0.6 : 1 },
        ]}
      >
        <Ionicons name="remove" size={18} color={colors.label} />
      </Pressable>
      <Text
        style={[styles.stepValue, large && styles.stepValueLarge, { color: colors.label }]}
        accessibilityLabel={`${label} ${value}`}
      >
        {value}
      </Text>
      <Pressable
        onPress={onIncrease}
        disabled={!canIncrease}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={`${label} 늘리기`}
        style={({ pressed }) => [
          styles.stepButton,
          { backgroundColor: colors.fill, opacity: !canIncrease ? 0.35 : pressed ? 0.6 : 1 },
        ]}
      >
        <Ionicons name="add" size={18} color={colors.label} />
      </Pressable>
    </View>
  );
}

function Chip({
  label,
  selected,
  onPress,
  colors,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  colors: ThemeColors;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.chip,
        { backgroundColor: selected ? colors.tint : colors.fill, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Text style={[styles.chipText, { color: selected ? colors.onTint : colors.label }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SCREEN_PADDING,
    paddingBottom: 8,
  },
  headerButton: {
    minWidth: 52,
    height: 32,
    justifyContent: 'center',
  },
  headerLeft: { alignItems: 'flex-start' },
  headerRight: { alignItems: 'flex-end' },
  headerButtonText: {
    fontSize: 16,
    fontWeight: '500',
    letterSpacing: -0.3,
    lineHeight: 21,
  },
  headerSave: { fontWeight: '700' },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.3,
    lineHeight: 21,
    textAlign: 'center',
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 6,
    gap: 12,
  },
  nameCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 64,
    borderRadius: 16,
    paddingLeft: 10,
    paddingRight: 14,
  },
  inputEmoji: {
    width: 44,
    height: 44,
    borderRadius: 12,
    fontSize: 24,
    fontWeight: '400',
    paddingVertical: 0,
    paddingHorizontal: 0,
    textAlign: 'center',
    textAlignVertical: 'center',
  },
  input: {
    flex: 1,
    fontSize: 19,
    fontWeight: '600',
    letterSpacing: -0.4,
    paddingVertical: 0,
  },
  clearButtonArea: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 16,
    marginTop: -6,
    paddingHorizontal: 4,
  },
  suggestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  suggestLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    marginRight: 2,
  },
  suggestAction: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  suggestChip: {
    width: 36,
    height: 36,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestEmoji: {
    fontSize: 18,
    lineHeight: 24,
    textAlign: 'center',
  },
  rankDot: {
    position: 'absolute',
    bottom: 3,
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  emojiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: EMOJI_GAP,
  },
  emojiCell: {
    width: 36,
    height: 36,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiChoice: {
    fontSize: 18,
    lineHeight: 24,
    textAlign: 'center',
  },
  group: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  groupNote: { paddingHorizontal: 4, marginTop: -4 },
  row: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    gap: 12,
  },
  rowLabel: {
    fontSize: 16,
    fontWeight: '500',
    letterSpacing: -0.3,
  },
  rowValueArea: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowValue: {
    flexShrink: 1,
    fontSize: 15.5,
    letterSpacing: -0.3,
  },
  moreValue: { fontSize: 13.5 },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 16,
  },
  panel: {
    paddingHorizontal: 16,
    paddingBottom: 14,
    gap: 10,
  },
  morePanel: { paddingTop: 2 },
  panelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  panelLabel: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '500',
    letterSpacing: -0.3,
  },
  panelCaption: {
    fontSize: 13,
    fontWeight: '500',
    letterSpacing: -0.2,
  },
  captionGap: { marginTop: 6 },
  modeSegment: { width: 124 },
  dayRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dayCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: {
    fontSize: 13.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  hint: {
    fontSize: 12,
    lineHeight: 17,
    letterSpacing: -0.1,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepButton: {
    width: 40,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: {
    minWidth: 44,
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.4,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  stepValueLarge: { minWidth: 52, fontSize: 22 },
  timeCard: { paddingHorizontal: 16, paddingVertical: 12, gap: 10 },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  timeValueArea: {
    flex: 1,
    alignItems: 'center',
  },
  timeValue: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  chip: {
    height: 32,
    minWidth: 44,
    paddingHorizontal: 12,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  unitInput: {
    minWidth: 56,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '600',
    paddingVertical: 0,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 6,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  deleteButton: {
    marginTop: 8,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: {
    fontSize: 15.5,
    fontWeight: '500',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
});

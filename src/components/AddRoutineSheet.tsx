import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  LayoutAnimation,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { emojiFont } from '../constants/emojiFont';
import { routinePointColor, withAlpha } from '../constants/emojiPalette';
import { EMOJI_CHOICES } from '../constants/routines';
import type { RoutineDraft } from '../hooks/useRoutineStore';
import type { HealthLink, HealthMetric, Routine, TargetMode } from '../models/types';
import {
  HEALTH_METRICS,
  formatHealthGoal,
  healthMetricInfo,
  isHealthUsable,
  requestHealthAccessDetail,
} from '../storage/health';
import { ensureReminderPermission, formatReminderTime } from '../storage/reminders';
import { SPACE, useTheme, type ThemeColors } from '../theme';
import { suggestEmojis } from '../utils/emoji';
import { lastEmoji } from '../utils/emojiText';
import {
  formatAmount,
  healthSyncInfo,
  syncTargetsFor,
  type HealthSyncSettings,
} from '../utils/healthSync';
import {
  MAX_DAILY_TARGET,
  UNIT_CHOICES,
  WEEKDAY_ORDER,
  dailyTargetOf,
  defaultAmount,
  dropsOf,
  goalFootnote,
  maxWeeklyGoal,
  parseAmount,
  repeatSummary,
  showsTargetMode,
  stepAmount,
  targetSummary,
  toggleRestDay,
} from '../utils/routineOptions';
import { BottomSheet } from './BottomSheet';
import { ConfirmDialog } from './ConfirmDialog';
import {
  FieldLabel,
  FormCard,
  FormHint,
  FormRow,
  FormSection,
  FormSwitch,
  GroupSeparator,
  RowSeparator,
  formStyles,
} from './FormParts';
import { RoutineCard } from './RoutineCard';
import { EYEBROW_HEIGHT, TITLE_ROW_HEIGHT, eyebrowTextStyle } from './ScreenHeader';
import { SegmentedControl, type Segment } from './SegmentedControl';

interface AddRoutineSheetProps {
  visible: boolean;
  /** 수정 중이면 그 루틴, 새로 만들 때는 null */
  editing: Routine | null;
  /** 지금 루틴들 — 최근에 쓴 이모지를 앞에 놓는다 */
  routines?: readonly Routine[];
  /** 설정 › 건강 앱 연동 — '한 번에' 도움말에 건강 앱 기록을 함께 알린다 */
  healthSync?: HealthSyncSettings;
  /** 설정 › 햅틱 진동 — 목표 −/+·단위를 누를 때 가벼운 진동 */
  haptics?: boolean;
  onClose: () => void;
  /** 저장 — 누르면 바로 저장되고 시트가 닫힌다 (호출부가 add/update를 고른다) */
  onSave: (draft: RoutineDraft) => void;
  onDelete: (routineId: string) => void;
}

const DEFAULT_EMOJI = '💧';
const DEFAULT_GOAL = 7;
const DEFAULT_REMINDER = '08:00';
const REMINDER_PRESETS = ['07:00', '12:30', '21:00'];
/** 카드 미리보기 한 변 — 옆 이모지 칸 2줄의 높이도 이 값이다 */
const PREVIEW_SIZE = 112;
/** 미리보기 옆 이모지 칸 — 2줄 × 4칸 (마지막 칸은 '···') */
const EMOJI_QUICK_COLUMNS = 4;
const EMOJI_QUICK_COUNT = EMOJI_QUICK_COLUMNS * 2 - 1;
/** '···' 로 펼친 전체 이모지 한 줄 칸 수 */
const EMOJI_FULL_COLUMNS = 8;
/** 단위 칩 한 줄 칸 수 — 7개 + '직접' = 4칸 × 2줄 */
const UNIT_COLUMNS = 4;
/** 반복 칸 · 요일 칸 높이 */
const DAY_CELL_HEIGHT = 32;
const STEP_BUTTON = { width: 40, height: 36 } as const;
/** 목표 스테퍼 전체 폭 — [−] 숫자 단위 [+] */
const STEPPER_WIDTH = 170;
/** 길게 누르면 — 이만큼 기다렸다가 이 간격으로 되풀이 */
const REPEAT_DELAY = 400;
const REPEAT_INTERVAL = 90;

const TARGET_MODE_SEGMENTS = [
  { key: 'atLeast', label: '이상' },
  { key: 'atMost', label: '이하' },
] as const satisfies ReadonlyArray<Segment<TargetMode>>;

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

/** 지금 열린 시트의 햅틱 설정 — 시트는 한 번에 하나만 열린다 */
let hapticsOn = true;

/** −/+·칩을 누를 때 가벼운 선택 진동 */
function tick() {
  if (!hapticsOn) return;
  Haptics.selectionAsync().catch(() => undefined);
}

function amountText(value: number | null): string {
  return value === null ? '' : String(value);
}

/**
 * 루틴 추가/수정 시트 — 전체 화면, 모아 스타일 (2027-01-02 사용자 승인 시안 · 여백은 theme 의 SPACE).
 *
 *   취소 / '새 루틴'·'루틴 수정' + 큰 제목(= 이름 입력칸)
 *   카드 미리보기(실제 RoutineCard) | 이모지 2줄×4칸 (첫 칸 = 이름 추천, 마지막 '···' = 전체)
 *   반복: 일주일에 [1~6·매일] 칸 막대 + 쉬는 요일 (같은 칸 폭)
 *   목표: 하루에 [−] N번 [+] (+ 이상·이하) / 한 번에 [−] 양 단위 [+] / 단위 칩 — 카드 아래 한 줄 요약
 *   알림 · 건강 앱으로 자동 완료(›, 아래 시트)
 *   맨 아래 '저장' (키보드 위로 따라 올라온다)
 *
 * - 열릴 때마다 새로 마운트된다(App 이 `key` 를 바꾼다) — 이전 입력이 남지 않는다.
 * - 이름이 비었을 때 저장을 누르면 제목 아래 안내를 보여 주고 이름 칸에 포커스를 준다.
 * - 건강 앱에 기록 보내기는 설정 › 건강 앱 연동으로 옮겼다 (루틴은 '한 번에' 양만 가진다).
 */
export function AddRoutineSheet({
  visible,
  editing,
  routines = [],
  healthSync,
  haptics = true,
  onClose,
  onSave,
  onDelete,
}: AddRoutineSheetProps) {
  const { colors, isDark } = useTheme();
  hapticsOn = haptics;
  const insets = useSafeAreaInsets();

  const [title, setTitle] = useState(editing?.title ?? '');
  const [emoji, setEmoji] = useState(editing?.emoji ?? DEFAULT_EMOJI);
  /** 미리보기 이모지 입력칸 — 이모지 한 덩어리만 유지된다 */
  const [emojiInput, setEmojiInput] = useState(editing?.emoji ?? DEFAULT_EMOJI);
  /** 사용자가 직접 이모지를 골랐는지 — 고른 뒤에는 이름 추천이 덮어쓰지 않는다 */
  const [emojiPickedByUser, setEmojiPickedByUser] = useState(editing !== null);
  const [emojiExpanded, setEmojiExpanded] = useState(false);
  const [emojiFocused, setEmojiFocused] = useState(false);

  const [weeklyGoal, setWeeklyGoal] = useState<number>(editing?.weeklyGoal ?? DEFAULT_GOAL);
  const [restDays, setRestDays] = useState<number[]>(editing?.restDays ?? []);
  const weeklyMax = maxWeeklyGoal(restDays);

  /** 하루에 N번 — 1번 + 이상 = 한 번 체크 */
  const [drops, setDrops] = useState(() => dropsOf(editing?.dailyTarget ?? null));
  const [targetMode, setTargetMode] = useState<TargetMode>(editing?.targetMode ?? 'atLeast');
  const dailyTarget = dailyTargetOf(drops, targetMode);

  const [unit, setUnit] = useState(editing?.unit ?? '');
  const [amount, setAmount] = useState<number | null>(editing?.amountPerAction ?? null);
  const [amountInput, setAmountInput] = useState(amountText(editing?.amountPerAction ?? null));
  const customUnit = unit !== '' && !(UNIT_CHOICES as readonly string[]).includes(unit);

  const [reminderTime, setReminderTime] = useState<string | null>(editing?.reminderTime ?? null);
  const [reminderNote, setReminderNote] = useState<string | null>(null);

  // 건강 앱 권한이 실제로 있을 때만 보여 준다 (무료 서명 설치는 권한이 빠질 수 있다)
  const showHealth = useMemo(() => isHealthUsable(), []);
  const [health, setHealth] = useState<HealthLink | null>(editing?.health ?? null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [healthSheetOpen, setHealthSheetOpen] = useState(false);
  const healthInfo = health ? healthMetricInfo(health.metric) : null;

  /** 저장을 누를 수 없는 이유를 제목 아래 보여 준다 */
  const [error, setError] = useState<string | null>(null);
  const titleRef = useRef<ComponentRef<typeof TextInput>>(null);
  const emojiRef = useRef<ComponentRef<typeof TextInput>>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  /** '목표' 섹션의 위치 — 한 번에 양·단위를 입력할 때 키보드 위로 올려 보인다 */
  const targetYRef = useRef(0);
  const revealTarget = () => {
    setTimeout(() => scrollRef.current?.scrollTo({ y: targetYRef.current, animated: true }), 250);
  };
  const savedRef = useRef(false);

  /* ── 이모지 ── */

  const suggestions = useMemo(() => suggestEmojis(title), [title]);

  // 이름을 입력하는 동안, 아직 직접 고르지 않았다면 1순위 추천을 자동 선택
  useEffect(() => {
    if (emojiPickedByUser) return;
    if (suggestions.length === 0) return;
    const next = suggestions[0];
    setEmoji(next);
    setEmojiInput(next);
  }, [suggestions, emojiPickedByUser]);

  /** 옆 2줄에 놓을 7개 — 이름 추천 1순위 → 최근 만든 루틴의 이모지 → 자주 쓰는 이모지 */
  const quickEmojis = useMemo(() => {
    const recent = [...routines]
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((routine) => routine.emoji);
    const ordered = [...suggestions.slice(0, 1), ...recent, ...EMOJI_CHOICES];
    return [...new Set(ordered)].slice(0, EMOJI_QUICK_COUNT);
  }, [routines, suggestions]);
  const allEmojis = useMemo(() => [...new Set([...suggestions, ...EMOJI_CHOICES])], [suggestions]);

  const selectEmoji = (next: string) => {
    setEmojiPickedByUser(true);
    setEmoji(next);
    setEmojiInput(next);
  };

  /** 이모지 칸에 키보드로 들어온 글자에서 마지막 이모지 한 덩어리만 남긴다 */
  const changeEmojiInput = (value: string) => {
    const found = lastEmoji(value);
    if (found) {
      selectEmoji(found);
      return;
    }
    // 이모지가 아닌 글자(한글·영문·공백)는 남기지 않는다
    setEmojiInput(value.length === 0 ? '' : emoji);
  };

  const toggleEmojiExpanded = () => {
    Keyboard.dismiss();
    animateLayout();
    setEmojiExpanded((current) => !current);
  };

  /* ── 목표 · 한 번에 ── */

  const changeDrops = (next: number) => {
    setDrops(Math.max(1, Math.min(MAX_DAILY_TARGET, next)));
  };

  const pickUnit = (next: string) => {
    if (next === unit) {
      // 고른 단위를 다시 누르면 단위·양을 비운다
      setUnit('');
      setAmount(null);
      setAmountInput('');
      return;
    }
    setUnit(next);
    if (amount !== null) {
      const initial = defaultAmount(next);
      setAmount(initial);
      setAmountInput(amountText(initial));
    }
  };

  const stepUnitAmount = (direction: 1 | -1) => {
    if (!unit) return;
    const next = stepAmount(amount, unit, direction);
    setAmount(next);
    setAmountInput(amountText(next));
  };

  const previewRoutine: Routine = {
    id: editing?.id ?? 'preview',
    title: title.trim() || '루틴 이름',
    emoji,
    weeklyGoal,
    createdAt: editing?.createdAt ?? 0,
    sortOrder: 0,
    restDays,
    ...(dailyTarget !== null ? { dailyTarget, targetMode } : {}),
    ...(unit ? { unit } : {}),
    ...(unit && amount !== null ? { amountPerAction: amount } : {}),
    ...(health ? { health } : {}),
  };

  const footnote = goalFootnote(dailyTarget, targetMode, unit ? amount : null, unit);
  const syncLine = useMemo(() => {
    if (!healthSync || !editing) return null;
    const targets = syncTargetsFor(healthSync, previewRoutine);
    if (targets.length === 0) return null;
    return targets
      .map(({ type, amount: value }) => formatAmount(value, healthSyncInfo(type).unit))
      .join(' · ');
    // previewRoutine 은 렌더마다 새로 만든다 — 그 재료만 본다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [healthSync, editing, unit, amount, health]);

  /* ── 알림 · 건강 앱 ── */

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

  const pickHealthMetric = (metric: HealthMetric | null) => {
    if (metric === null) {
      setHealth(null);
      return;
    }
    if (health?.metric === metric) return;
    setHealth({ metric, goal: healthMetricInfo(metric).defaultGoal });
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

  /* ── 저장 · 삭제 ── */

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
        amountPerAction: unit ? amount : null,
        dailyTarget,
        targetMode,
        restDays,
        // 연동 칸이 숨겨져 있으면 기존 연동 값은 건드리지 않는다
        ...(showHealth ? { health } : {}),
      });
      onClose();
    } catch (cause) {
      // 저장에 실패하면 잠금을 풀어 다시 누를 수 있게 한다
      savedRef.current = false;
      setError('저장하지 못했어요. 다시 한 번 눌러 주세요.');
      console.warn('[routine] 저장에 실패했습니다.', cause);
    }
  };

  const [confirmVisible, setConfirmVisible] = useState(false);
  const confirmDelete = () => {
    if (!editing) return;
    setConfirmVisible(false);
    onDelete(editing.id);
    onClose();
  };

  const dangerSoft = withAlpha(colors.danger, isDark ? 0.18 : 0.1);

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
      >
        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={[styles.content, { paddingTop: insets.top + SPACE.cell }]}
          keyboardShouldPersistTaps="always"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="취소"
            hitSlop={12}
            style={styles.cancel}
          >
            <Text style={[styles.cancelText, { color: colors.tint }]}>취소</Text>
          </Pressable>

          {/* 머리글 — 큰 제목이 곧 이름 입력칸 */}
          <View style={styles.eyebrowRow}>
            <Text style={[eyebrowTextStyle, { color: colors.secondaryLabel }]}>
              {editing ? '루틴 수정' : '새 루틴'}
            </Text>
          </View>
          <TextInput
            ref={titleRef}
            value={title}
            onChangeText={(next) => {
              setTitle(next);
              if (error) setError(null);
            }}
            placeholder="루틴 이름"
            placeholderTextColor={colors.tertiaryLabel}
            maxLength={24}
            returnKeyType="done"
            autoCorrect={false}
            autoFocus={!editing}
            onSubmitEditing={() => Keyboard.dismiss()}
            accessibilityLabel="루틴 이름"
            style={[styles.titleInput, { color: colors.label }]}
          />
          {error ? (
            <Text
              style={[styles.errorText, { color: colors.danger }]}
              accessibilityLiveRegion="polite"
            >
              {error}
            </Text>
          ) : null}

          {/* 카드 미리보기 + 이모지 2줄 */}
          <View style={styles.previewRow}>
            <View>
              <View pointerEvents="none">
                <RoutineCard
                  routine={previewRoutine}
                  completed={false}
                  color={routinePointColor(previewRoutine)}
                  width={PREVIEW_SIZE}
                  onToggle={noop}
                  onEdit={noop}
                  goal={weeklyGoal >= 7 ? '매일' : `주 ${weeklyGoal}회`}
                  progress={
                    dailyTarget !== null
                      ? { count: 0, target: dailyTarget, mode: targetMode }
                      : null
                  }
                />
              </View>
              {/* 카드의 이모지를 누르면 키보드로 어떤 이모지든 넣을 수 있다 */}
              <TextInput
                ref={emojiRef}
                value={emojiInput}
                onChangeText={changeEmojiInput}
                onFocus={() => setEmojiFocused(true)}
                onBlur={() => {
                  setEmojiFocused(false);
                  if (!emojiInput) setEmojiInput(emoji);
                }}
                caretHidden
                maxLength={40}
                accessibilityLabel="루틴 이모지 직접 입력"
                accessibilityHint="아이폰 이모지 키보드로 어떤 이모지든 입력할 수 있어요."
                style={[
                  styles.emojiInput,
                  emojiFont(),
                  {
                    color: 'transparent',
                    borderColor: emojiFocused ? colors.tint : 'transparent',
                  },
                ]}
              />
            </View>
            <View style={styles.quickGrid}>
              {[0, 1].map((row) => (
                <View key={row} style={styles.quickRow}>
                  {Array.from({ length: EMOJI_QUICK_COLUMNS }, (_, column) => {
                    const index = row * EMOJI_QUICK_COLUMNS + column;
                    if (index === EMOJI_QUICK_COUNT) {
                      return (
                        <Pressable
                          key="more"
                          onPress={toggleEmojiExpanded}
                          accessibilityRole="button"
                          accessibilityLabel={emojiExpanded ? '이모지 접기' : '이모지 더 보기'}
                          accessibilityState={{ expanded: emojiExpanded }}
                          style={({ pressed }) => [
                            styles.quickCell,
                            {
                              backgroundColor: emojiExpanded ? colors.tintSoft : colors.surface,
                              borderColor: emojiExpanded ? colors.tint : 'transparent',
                              opacity: pressed ? 0.6 : 1,
                            },
                          ]}
                        >
                          <Ionicons
                            name="ellipsis-horizontal"
                            size={20}
                            color={emojiExpanded ? colors.tint : colors.secondaryLabel}
                          />
                        </Pressable>
                      );
                    }
                    const choice = quickEmojis[index];
                    if (!choice) return <View key={index} style={styles.quickCell} />;
                    const selected = choice === emoji;
                    const suggested = index === 0 && suggestions[0] === choice;
                    return (
                      <EmojiCell
                        key={choice}
                        emoji={choice}
                        selected={selected}
                        suggested={suggested}
                        onPress={() => selectEmoji(choice)}
                        colors={colors}
                        style={styles.quickCell}
                        large
                      />
                    );
                  })}
                </View>
              ))}
            </View>
          </View>

          {emojiExpanded ? (
            <FormSection>
              <FormCard padded>
                <FieldLabel
                  right={
                    <Pressable
                      onPress={() => emojiRef.current?.focus()}
                      hitSlop={8}
                      accessibilityRole="button"
                    >
                      <Text style={[styles.linkText, { color: colors.tint }]}>키보드로 입력</Text>
                    </Pressable>
                  }
                >
                  이모지
                </FieldLabel>
                <View style={styles.fullGrid}>
                  {chunk(allEmojis, EMOJI_FULL_COLUMNS).map((line, lineIndex) => (
                    <View key={lineIndex} style={styles.fullRow}>
                      {Array.from({ length: EMOJI_FULL_COLUMNS }, (_, column) => {
                        const choice = line[column];
                        if (!choice) return <View key={column} style={styles.fullCell} />;
                        return (
                          <EmojiCell
                            key={choice}
                            emoji={choice}
                            selected={choice === emoji}
                            suggested={false}
                            onPress={() => selectEmoji(choice)}
                            colors={colors}
                            style={styles.fullCell}
                            filled
                          />
                        );
                      })}
                    </View>
                  ))}
                </View>
              </FormCard>
            </FormSection>
          ) : null}

          {/* 반복 */}
          <FormSection title="반복" right={repeatSummary(weeklyGoal, restDays)}>
            <FormCard padded>
              <FieldLabel>일주일에</FieldLabel>
              <View style={styles.dayGrid}>
                {[1, 2, 3, 4, 5, 6, 7].map((count) => {
                  const daily = count === 7;
                  const filled = weeklyGoal >= 7 || count <= weeklyGoal;
                  const selected = daily ? weeklyGoal >= 7 : count === weeklyGoal;
                  const disabled = !daily && count > weeklyMax;
                  return (
                    <Pressable
                      key={count}
                      onPress={() => setWeeklyGoal(count)}
                      disabled={disabled}
                      accessibilityRole="radio"
                      accessibilityLabel={daily ? '매일' : `주 ${count}회`}
                      accessibilityState={{ selected, disabled }}
                      style={({ pressed }) => [
                        styles.dayCell,
                        {
                          backgroundColor: filled && !disabled ? colors.tint : colors.fill,
                          opacity: disabled ? 0.35 : pressed ? 0.7 : 1,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayCellText,
                          {
                            color: filled && !disabled ? colors.onTint : colors.secondaryLabel,
                            fontWeight: selected ? '800' : '600',
                          },
                        ]}
                      >
                        {daily ? '매일' : count}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <GroupSeparator />
              <FieldLabel>쉬는 요일</FieldLabel>
              <View style={styles.dayGrid}>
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
                      style={({ pressed }) => [
                        styles.dayCell,
                        styles.restCell,
                        {
                          backgroundColor: resting ? dangerSoft : colors.fill,
                          borderColor: resting ? colors.danger : 'transparent',
                          opacity: pressed ? 0.7 : 1,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayCellText,
                          { color: resting ? colors.danger : colors.secondaryLabel },
                        ]}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {restDays.length > 0 ? (
                <View style={styles.hintGap}>
                  <FormHint>쉬는 요일은 기록·연속·알림에서 빠져요.</FormHint>
                </View>
              ) : null}
            </FormCard>
          </FormSection>

          {/* 목표 */}
          <View onLayout={(event) => (targetYRef.current = event.nativeEvent.layout.y)}>
            <FormSection title="목표" right={targetSummary(dailyTarget, targetMode)}>
              <FormCard padded>
                {/* 하루에 — 왼쪽 라벨(+ 이상·이하), 오른쪽 [−] 4 번 [+] */}
                <View style={styles.goalRow}>
                  <View style={styles.goalLabelArea}>
                    <Text numberOfLines={1} style={[styles.goalLabel, { color: colors.label }]}>
                      하루에
                    </Text>
                    {showsTargetMode(drops, targetMode) ? (
                      <View style={styles.modeSegment}>
                        <SegmentedControl
                          segments={TARGET_MODE_SEGMENTS}
                          value={targetMode}
                          onChange={(next) => {
                            tick();
                            setTargetMode(next);
                          }}
                          compact
                        />
                      </View>
                    ) : null}
                  </View>
                  <Stepper
                    minusLabel="하루 횟수 줄이기"
                    plusLabel="하루 횟수 늘리기"
                    minusDisabled={drops <= 1}
                    plusDisabled={drops >= MAX_DAILY_TARGET}
                    onStep={(direction) => changeDrops(drops + direction)}
                    colors={colors}
                  >
                    <View
                      style={styles.stepValue}
                      accessible
                      accessibilityLabel={`하루 ${drops}번`}
                    >
                      <Text style={[styles.stepNumber, { color: colors.label }]}>{drops}</Text>
                      <Text style={[styles.stepUnit, { color: colors.secondaryLabel }]}>번</Text>
                    </View>
                  </Stepper>
                </View>
                <GroupSeparator />
                {/* 한 번에 — 같은 스테퍼, 숫자는 눌러서 직접 입력 */}
                <View style={styles.goalRow}>
                  <View style={styles.goalLabelArea}>
                    <Text numberOfLines={1} style={[styles.goalLabel, { color: colors.label }]}>
                      한 번에
                    </Text>
                  </View>
                  <Stepper
                    minusLabel="한 번에 양 줄이기"
                    plusLabel="한 번에 양 늘리기"
                    minusDisabled={!unit || amount === null}
                    plusDisabled={!unit}
                    onStep={stepUnitAmount}
                    colors={colors}
                  >
                    <View style={styles.stepValue}>
                      <TextInput
                        value={amountInput}
                        onChangeText={(text) => {
                          setAmountInput(text);
                          setAmount(parseAmount(text, unit));
                        }}
                        onFocus={revealTarget}
                        onBlur={() => setAmountInput(amountText(amount))}
                        editable={unit !== ''}
                        placeholder="–"
                        placeholderTextColor={colors.tertiaryLabel}
                        keyboardType="decimal-pad"
                        maxLength={6}
                        accessibilityLabel="한 번에 양"
                        style={[styles.stepNumber, styles.stepInput, { color: colors.label }]}
                      />
                      {unit ? (
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.stepUnit,
                            styles.stepUnitShrink,
                            { color: colors.secondaryLabel },
                          ]}
                        >
                          {unit}
                        </Text>
                      ) : null}
                    </View>
                  </Stepper>
                </View>
                {/* 단위 — 카드 안 16 여백 안에서 4칸 × 2줄, 모두 같은 너비 */}
                <View style={styles.unitSection}>
                  <FieldLabel>단위</FieldLabel>
                  <View style={styles.unitGrid}>
                    {chunk<string | null>([...UNIT_CHOICES, null], UNIT_COLUMNS).map(
                      (line, lineIndex) => (
                        <View key={lineIndex} style={styles.unitLine}>
                          {line.map((choice) =>
                            choice === null ? (
                              <TextInput
                                key="custom"
                                value={customUnit ? unit : ''}
                                onChangeText={(text) =>
                                  setUnit(text.replace(/\s/g, '').slice(0, 6))
                                }
                                onFocus={revealTarget}
                                placeholder="직접"
                                placeholderTextColor={colors.label}
                                maxLength={6}
                                accessibilityLabel="단위 직접 입력"
                                style={[
                                  styles.chip,
                                  styles.unitInput,
                                  styles.unitCell,
                                  {
                                    backgroundColor: customUnit ? colors.tint : colors.fill,
                                    color: customUnit ? colors.onTint : colors.label,
                                  },
                                ]}
                              />
                            ) : (
                              <Chip
                                key={choice}
                                label={choice}
                                selected={choice === unit}
                                onPress={() => {
                                  tick();
                                  pickUnit(choice);
                                }}
                                colors={colors}
                                style={styles.unitCell}
                              />
                            ),
                          )}
                        </View>
                      ),
                    )}
                  </View>
                </View>
              </FormCard>
              {/* 카드 아래 한 줄 — 4번 체크하면 오늘 완료 · 하루 2,000 mL */}
              <View style={styles.noteGap}>
                <FormHint color={colors.secondaryLabel}>
                  {[footnote, syncLine ? `누를 때마다 건강 앱에 ${syncLine}` : null]
                    .filter(Boolean)
                    .join(' · ')}
                </FormHint>
              </View>
            </FormSection>
          </View>

          {/* 알림 · 건강 앱 자동 완료 */}
          <FormSection>
            <FormCard>
              <FormRow
                title="알림"
                right={
                  <FormSwitch
                    value={reminderTime !== null}
                    onValueChange={toggleReminder}
                    accessibilityLabel="매일 알림"
                  />
                }
              />
              {reminderTime ? (
                <View style={[formStyles.insetX, formStyles.insetBottom]}>
                  <View style={styles.timeRow}>
                    <StepButton
                      icon="remove"
                      label="10분 앞당기기"
                      onPress={() => setReminderTime(shiftTime(reminderTime, -10))}
                      colors={colors}
                    />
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
                    <StepButton
                      icon="add"
                      label="10분 늦추기"
                      onPress={() => setReminderTime(shiftTime(reminderTime, 10))}
                      colors={colors}
                    />
                  </View>
                  <View style={styles.presetRow}>
                    {REMINDER_PRESETS.map((preset) => (
                      <Chip
                        key={preset}
                        label={formatReminderTime(preset)}
                        selected={preset === reminderTime}
                        onPress={() => setReminderTime(preset)}
                        colors={colors}
                        style={styles.unitCell}
                      />
                    ))}
                  </View>
                  <View style={styles.hintGap}>
                    <FormHint>이미 했으면 안 울려요</FormHint>
                  </View>
                </View>
              ) : null}
              {showHealth ? (
                <>
                  <RowSeparator />
                  <FormRow
                    title="건강 앱으로 자동 완료"
                    value={health ? formatHealthGoal(health) : '안 씀'}
                    chevron
                    onPress={() => {
                      Keyboard.dismiss();
                      setHealthSheetOpen(true);
                    }}
                  />
                </>
              ) : null}
            </FormCard>
            {reminderNote ? (
              <View style={styles.noteGap}>
                <FormHint color={colors.danger}>{reminderNote}</FormHint>
              </View>
            ) : null}
          </FormSection>

          {editing ? (
            <FormSection>
              <FormCard>
                <Pressable
                  onPress={() => setConfirmVisible(true)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.deleteRow, { opacity: pressed ? 0.6 : 1 }]}
                >
                  <Text style={[styles.deleteText, { color: colors.danger }]}>루틴 삭제</Text>
                </Pressable>
              </FormCard>
            </FormSection>
          ) : null}
        </ScrollView>

        {/* 맨 아래 저장 — 키보드가 올라오면 함께 올라온다 */}
        <View
          style={[
            styles.saveBar,
            {
              backgroundColor: colors.background,
              paddingBottom: Math.max(insets.bottom, SPACE.cardInset),
            },
          ]}
        >
          <Pressable
            onPress={handleSave}
            accessibilityRole="button"
            accessibilityLabel={editing ? '수정 저장' : '루틴 저장'}
            style={({ pressed }) => [
              styles.saveButton,
              { backgroundColor: colors.label, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Text style={[styles.saveText, { color: colors.background }]}>저장</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {healthSheetOpen ? (
        <BottomSheet title="건강 앱으로 자동 완료" onClose={() => setHealthSheetOpen(false)}>
          <FieldLabel>무엇으로</FieldLabel>
          <View style={styles.chipWrap}>
            {[null, ...HEALTH_METRICS].map((item) => {
              const key = item?.key ?? null;
              return (
                <Chip
                  key={key ?? 'off'}
                  label={item ? item.label : '안 씀'}
                  selected={(health?.metric ?? null) === key}
                  onPress={() => pickHealthMetric(key)}
                  colors={colors}
                />
              );
            })}
          </View>
          {health && healthInfo ? (
            <>
              <GroupSeparator />
              <FieldLabel>오늘 합계가</FieldLabel>
              <View style={styles.amountRow}>
                <StepButton
                  icon="remove"
                  label="건강 목표 줄이기"
                  disabled={health.goal <= healthInfo.step}
                  onPress={() => changeHealthGoal(-1)}
                  colors={colors}
                />
                <Text style={[styles.healthGoal, { color: colors.label }]}>
                  {`${health.goal.toLocaleString('ko-KR')}${healthInfo.unit === '걸음' ? '보' : healthInfo.unit} 이상`}
                </Text>
                <StepButton
                  icon="add"
                  label="건강 목표 늘리기"
                  onPress={() => changeHealthGoal(1)}
                  colors={colors}
                />
              </View>
            </>
          ) : null}
          <View style={styles.hintGap}>
            {healthError ? (
              <FormHint color={colors.danger}>건강 앱 연결 실패: {healthError}</FormHint>
            ) : (
              <FormHint>앱을 열 때 그날 합계가 목표를 넘으면 자동으로 체크해요.</FormHint>
            )}
            {health &&
            healthSync &&
            editing &&
            syncConflictLabel(health, healthSync, editing.id) ? (
              <FormHint>{syncConflictLabel(health, healthSync, editing.id)}</FormHint>
            ) : null}
          </View>
        </BottomSheet>
      ) : null}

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

function noop() {}

function chunk<T>(items: readonly T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) result.push(items.slice(i, i + size));
  return result;
}

/** 자동 완료 지표가 설정의 기록 보내기와 겹치면 한 줄 안내 */
function syncConflictLabel(
  health: HealthLink,
  sync: HealthSyncSettings,
  routineId: string,
): string | null {
  const type = health.metric === 'water' ? 'water' : health.metric === 'mindful' ? 'mindful' : null;
  if (!type || !sync[type].enabled || !sync[type].routineIds.includes(routineId)) return null;
  const label = healthSyncInfo(type).label;
  return `설정 › 건강 앱 연동의 ${label} 기록 보내기에 연결된 루틴이에요. 같이 쓰면 ${label} 기록 보내기는 쉬어요.`;
}

/** 이모지 한 칸 */
function EmojiCell({
  emoji,
  selected,
  suggested,
  onPress,
  colors,
  style,
  large = false,
  filled = false,
}: {
  emoji: string;
  selected: boolean;
  suggested: boolean;
  onPress: () => void;
  colors: ThemeColors;
  style: object;
  large?: boolean;
  filled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${suggested ? '추천 ' : ''}이모지 ${emoji}`}
      style={({ pressed }) => [
        style,
        {
          backgroundColor: selected ? colors.tintSoft : filled ? colors.background : colors.surface,
          borderColor: selected ? colors.tint : 'transparent',
          opacity: pressed ? 0.6 : 1,
        },
      ]}
    >
      <Text style={[large ? styles.quickEmoji : styles.fullEmoji, emojiFont()]}>{emoji}</Text>
      {suggested && !selected ? (
        <View style={[styles.suggestDot, { backgroundColor: colors.tint }]} />
      ) : null}
    </Pressable>
  );
}

/**
 * 목표 스테퍼 — [−] 값 [+], 폭 170. 버튼을 길게 누르면 계속 바뀐다.
 * 값(children)은 가운데, 숫자 ExtraBold 22 + 단위 14.
 */
function Stepper({
  minusLabel,
  plusLabel,
  minusDisabled,
  plusDisabled,
  onStep,
  colors,
  children,
}: {
  minusLabel: string;
  plusLabel: string;
  minusDisabled: boolean;
  plusDisabled: boolean;
  onStep: (direction: 1 | -1) => void;
  colors: ThemeColors;
  children: ReactNode;
}) {
  return (
    <View style={styles.stepper}>
      <StepButton
        icon="remove"
        label={minusLabel}
        disabled={minusDisabled}
        onPress={() => onStep(-1)}
        repeat
        colors={colors}
      />
      {children}
      <StepButton
        icon="add"
        label={plusLabel}
        disabled={plusDisabled}
        onPress={() => onStep(1)}
        repeat
        colors={colors}
      />
    </View>
  );
}

/** − / + 네모 버튼 — repeat 면 길게 누르는 동안 되풀이 (매번 최신 onPress 를 부른다) */
function StepButton({
  icon,
  label,
  onPress,
  disabled = false,
  repeat = false,
  colors,
}: {
  icon: 'add' | 'remove';
  label: string;
  onPress: () => void;
  disabled?: boolean;
  repeat?: boolean;
  colors: ThemeColors;
}) {
  const onPressRef = useRef(onPress);
  onPressRef.current = onPress;
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stop = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  };
  useEffect(() => stop, []);
  useEffect(() => {
    if (disabled) stop();
  }, [disabled]);

  return (
    <Pressable
      onPress={() => {
        tick();
        onPress();
      }}
      onLongPress={
        repeat
          ? () => {
              stop();
              timerRef.current = setInterval(() => {
                tick();
                onPressRef.current();
              }, REPEAT_INTERVAL);
            }
          : undefined
      }
      delayLongPress={REPEAT_DELAY}
      onPressOut={stop}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.stepButton,
        { backgroundColor: colors.fill, opacity: disabled ? 0.35 : pressed ? 0.6 : 1 },
      ]}
    >
      <Ionicons name={icon} size={18} color={colors.label} />
    </Pressable>
  );
}

function Chip({
  label,
  selected,
  onPress,
  colors,
  style,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  colors: ThemeColors;
  style?: object;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.chip,
        style,
        { backgroundColor: selected ? colors.tint : colors.fill, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Text
        numberOfLines={1}
        style={[styles.chipText, { color: selected ? colors.onTint : colors.label }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: {
    paddingHorizontal: SPACE.screen,
    paddingBottom: SPACE.sectionGap,
  },
  cancel: {
    alignSelf: 'flex-start',
    height: 32,
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '500',
    letterSpacing: -0.3,
  },
  eyebrowRow: {
    height: EYEBROW_HEIGHT,
    justifyContent: 'center',
  },
  titleInput: {
    height: TITLE_ROW_HEIGHT,
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -1,
    paddingVertical: 0,
    paddingHorizontal: 0,
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 16,
  },
  previewRow: {
    flexDirection: 'row',
    gap: SPACE.gap,
    marginTop: SPACE.headerToContent,
  },
  emojiInput: {
    position: 'absolute',
    left: 6,
    top: 6,
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1.5,
    fontSize: 24,
    textAlign: 'center',
    paddingVertical: 0,
    paddingHorizontal: 0,
  },
  quickGrid: {
    flex: 1,
    height: PREVIEW_SIZE,
    gap: SPACE.cell,
  },
  quickRow: {
    flex: 1,
    flexDirection: 'row',
    gap: SPACE.cell,
  },
  quickCell: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickEmoji: {
    fontSize: 24,
    lineHeight: 30,
    textAlign: 'center',
  },
  suggestDot: {
    position: 'absolute',
    bottom: 5,
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  linkText: {
    fontSize: 12,
    fontWeight: '600',
  },
  fullGrid: { gap: SPACE.cell },
  fullRow: {
    flexDirection: 'row',
    gap: SPACE.cell,
  },
  fullCell: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullEmoji: {
    fontSize: 20,
    lineHeight: 26,
    textAlign: 'center',
  },
  dayGrid: {
    flexDirection: 'row',
    gap: SPACE.cell,
  },
  dayCell: {
    flex: 1,
    height: DAY_CELL_HEIGHT,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restCell: { borderWidth: 1.5 },
  dayCellText: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  hintGap: {
    marginTop: SPACE.labelToControl,
    gap: 4,
  },
  noteGap: {
    marginTop: SPACE.labelToControl,
    paddingHorizontal: SPACE.cardInset,
  },
  modeSegment: { width: '100%', maxWidth: 112 },
  /** 목표 한 줄 — 왼쪽 라벨, 오른쪽 스테퍼 (세로 가운데) */
  goalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.gap,
    minHeight: STEP_BUTTON.height,
  },
  goalLabelArea: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    gap: SPACE.labelToControl,
  },
  goalLabel: {
    fontSize: 15.5,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  stepper: {
    width: STEPPER_WIDTH,
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepValue: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: 3,
  },
  stepNumber: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  stepInput: {
    minWidth: 20,
    maxWidth: 62,
    textAlign: 'center',
    paddingVertical: 0,
    paddingHorizontal: 0,
  },
  stepUnit: {
    fontSize: 14,
    fontWeight: '600',
  },
  stepUnitShrink: { flexShrink: 1 },
  unitSection: { marginTop: SPACE.group },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.gap,
  },
  unitGrid: {
    gap: SPACE.cell,
  },
  unitLine: {
    flexDirection: 'row',
    gap: SPACE.cell,
  },
  /** 한 줄을 같은 너비로 나눠 갖는 칩 (카드 안 여백을 넘지 않게) */
  unitCell: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 4,
  },
  healthGoal: {
    flex: 1,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.5,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  stepButton: {
    width: STEP_BUTTON.width,
    height: STEP_BUTTON.height,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.gap,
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
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.cell,
    marginTop: SPACE.labelToControl,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.cell,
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
  deleteRow: {
    height: SPACE.row,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: {
    fontSize: 15.5,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  saveBar: {
    paddingHorizontal: SPACE.screen,
    paddingTop: SPACE.gap,
  },
  saveButton: {
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
});

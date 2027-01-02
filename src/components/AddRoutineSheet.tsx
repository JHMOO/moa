import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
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

import { routinePointColor } from '../constants/emojiPalette';
import { EMOJI_CHOICES, WEEKLY_GOAL_OPTIONS } from '../constants/routines';
import type { RoutineDraft } from '../hooks/useRoutineStore';
import { ConfirmDialog } from './ConfirmDialog';
import type { Routine } from '../models/types';
import { SCREEN_PADDING, useTheme } from '../theme';
import { suggestEmojis } from '../utils/emoji';
import { lastEmoji } from '../utils/emojiText';
import { PrimaryButton } from './PrimaryButton';
import type { HealthLink, HealthMetric, TargetMode } from '../models/types';
import {
  HEALTH_METRICS,
  healthMetricInfo,
  isHealthUsable,
  requestHealthAccessDetail,
} from '../storage/health';
import { SegmentedControl, type Segment } from './SegmentedControl';
import { ensureReminderPermission, formatReminderTime } from '../storage/reminders';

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
const TARGET_SEGMENTS = [
  { key: 'off', label: '안 씀' },
  { key: 'atLeast', label: 'N회 이상' },
  { key: 'atMost', label: 'N회 이하' },
] as const satisfies ReadonlyArray<Segment<'off' | TargetMode>>;
const TARGET_PRESETS = [1, 2, 3, 5, 8, 10];
const EMOJI_GAP = 5;
/** 자주 쓰는 이모지 한 줄 칸 수 */
const EMOJI_COLUMNS = 8;
const DEFAULT_GOAL = 7;
const DEFAULT_REMINDER = '08:00';
const REMINDER_PRESETS = ['07:00', '12:30', '21:00'];
const UNIT_PRESETS = ['잔', '쪽', '분', '회', 'km'];

/** `HH:MM` 에 분을 더한다 (하루를 넘으면 돌아온다) */
function shiftTime(time: string, minutes: number): string {
  const [hour, minute] = time.split(':').map(Number);
  const total = (((hour * 60 + minute + minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/**
 * 루틴 추가/수정 시트 — 전체 화면 모달.
 *
 * 저장 버튼은 **화면 아래에 고정된 단 하나**다. 헤더에는 '취소'만 둔다
 * (같은 일을 하는 버튼을 두 군데 두면 어느 쪽이 눌렸는지 헷갈리고,
 *  상단 작은 글자 버튼은 키보드가 올라왔을 때 터치가 빗나가기 쉽다).
 *
 * - 이 컴포넌트는 열릴 때마다 **새로 마운트**된다(App이 `key`를 바꾼다).
 *   그래서 폼 값·제출 잠금이 이전 열림에서 남아 저장을 막는 일이 없다.
 * - 저장 버튼은 `disabled`로 잠그지 않는다. 눌리지 않는 버튼은 "고장"으로 보이므로,
 *   이름이 비었을 때는 **버튼이 눌리면 그 자리에서 안내 문구를 보여 주고** 이름 칸으로 포커스를 준다.
 * - `keyboardShouldPersistTaps="always"` + 전체 화면 Modal — 키보드가 올라온 상태의 첫 탭도 먹힌다.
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
   * 한 줄에 8칸 — 칸 크기를 재어 둔 폭에서 계산해, 왼쪽·오른쪽 끝이 아래 주간 목표 줄과 맞게 한다.
   * (예전엔 36pt 고정이라 8칸 뒤 오른쪽에 빈 틈이 남았다)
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
  /** 하루 목표 횟수 (null = 끔) */
  const [dailyTarget, setDailyTarget] = useState<number | null>(editing?.dailyTarget ?? null);
  const [targetMode, setTargetMode] = useState<TargetMode>(editing?.targetMode ?? 'atLeast');
  const [restDays, setRestDays] = useState<number[]>(editing?.restDays ?? []);
  // 건강 앱 권한이 실제로 있을 때만 보여 준다 (AltStore 무료 서명은 권한이 빠진다)
  const showHealth = useMemo(() => isHealthUsable(), []);
  const [health, setHealth] = useState<HealthLink | null>(editing?.health ?? null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const healthInfo = health ? healthMetricInfo(health.metric) : null;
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
  const toggleRestDay = (day: number) =>
    setRestDays((current) => {
      if (current.includes(day)) return current.filter((value) => value !== day);
      // 일주일을 전부 쉬는 날로 둘 수는 없다
      return current.length >= 6 ? current : [...current, day].sort((a, b) => a - b);
    });

  const toggleReminder = async (on: boolean) => {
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

  /** 저장을 누를 수 없는 이유를 버튼 옆에 보여 준다 */
  const [error, setError] = useState<string | null>(null);

  const titleRef = useRef<ComponentRef<typeof TextInput>>(null);
  const savedRef = useRef(false);

  const trimmedTitle = title.trim();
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
        ...(showHealth ? { health } : {}),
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

  const emojiColor = routinePointColor({ id: 'sheet', emoji });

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
        {/* 헤더 — 저장 버튼은 여기 두지 않는다 (아래 고정 버튼 하나뿐) */}
        <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="취소"
            hitSlop={12}
            style={styles.headerButton}
          >
            <Text style={[styles.headerButtonText, { color: colors.secondaryLabel }]}>취소</Text>
          </Pressable>

          <Text style={[styles.headerTitle, { color: colors.label }]}>
            {editing ? '루틴 수정' : '새 루틴'}
          </Text>

          <View style={styles.headerButton} />
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="always"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
        >
          {/* 이름 — 왼쪽 이모지는 키보드로 직접 입력할 수 있는 칸 */}
          <View style={[styles.inputRow, { borderBottomColor: colors.hairline }]}>
            <TextInput
              value={emojiInput}
              onChangeText={changeEmojiInput}
              selectTextOnFocus
              maxLength={40}
              accessibilityLabel="루틴 이모지 직접 입력"
              accessibilityHint="아이폰 이모지 키보드로 어떤 이모지든 입력할 수 있어요."
              style={[styles.inputEmoji, { color: colors.label }, emojiFont()]}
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
                <Text style={[styles.clearButton, { color: colors.tertiaryLabel }]}>✕</Text>
              </Pressable>
            ) : null}
          </View>

          <Text style={[styles.keyboardHint, { color: colors.tertiaryLabel }]}>
            왼쪽 이모지를 누르면 키보드로 어떤 이모지든 직접 입력할 수 있어요.
          </Text>

          {/* 추천 이모지 */}
          <View style={styles.sectionRow}>
            <Text style={[styles.sectionLabel, { color: colors.secondaryLabel }]}>추천 이모지</Text>
            {suggestions.length > 0 ? (
              <Pressable onPress={useSuggestionMode} hitSlop={8} accessibilityRole="button">
                <Text
                  style={[
                    styles.sectionAction,
                    { color: emojiPickedByUser ? colors.tint : colors.tertiaryLabel },
                  ]}
                >
                  {emojiPickedByUser ? '추천으로 되돌리기' : '이름에 맞춰 자동 선택'}
                </Text>
              </Pressable>
            ) : (
              <Text style={[styles.sectionAction, { color: colors.tertiaryLabel }]}>
                이름을 입력하면 자동으로 골라요
              </Text>
            )}
          </View>

          <View style={styles.chipRow}>
            {suggestions.length === 0 ? (
              <Text style={[styles.emptyHint, { color: colors.tertiaryLabel }]}>
                예: 물 마시기 → 💧 · 스트레칭 → 🧘 · 독서 → 📚
              </Text>
            ) : (
              suggestions.map((candidate, index) => {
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
                        backgroundColor: selected ? colors.tintSoft : colors.fill,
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
              })
            )}
          </View>

          {/* 자주 쓰는 이모지 */}
          <Text style={[styles.sectionLabel, { color: colors.secondaryLabel, marginTop: 10 }]}>
            자주 쓰는 이모지
          </Text>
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
                      backgroundColor: selected ? colors.tintSoft : colors.fill,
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
                onPress={() => setEmojiExpanded((open) => !open)}
                accessibilityRole="button"
                accessibilityLabel={emojiExpanded ? '이모지 접기' : '이모지 더 보기'}
                style={({ pressed }) => [
                  styles.emojiCell,
                  emojiCellBox,
                  {
                    backgroundColor: colors.fill,
                    borderColor: 'transparent',
                    opacity: pressed ? 0.6 : 1,
                  },
                ]}
              >
                <Text style={[styles.emojiMore, { color: colors.secondaryLabel }]}>
                  {emojiExpanded ? '⌃' : '⌄'}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {/* 주간 목표 */}
          <Text style={[styles.sectionLabel, { color: colors.secondaryLabel, marginTop: 10 }]}>
            주간 목표 (월~일)
          </Text>
          <View style={styles.goalRow}>
            {WEEKLY_GOAL_OPTIONS.map((option) => {
              const selected = option === weeklyGoal;
              return (
                <Pressable
                  key={option}
                  onPress={() => setWeeklyGoal(option)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={[
                    styles.goalChip,
                    { backgroundColor: selected ? colors.label : colors.fill },
                  ]}
                >
                  <Text
                    style={[
                      styles.goalChipText,
                      { color: selected ? colors.background : colors.secondaryLabel },
                    ]}
                  >
                    {option === 7 ? '매일' : option}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* 쉬는 날 */}
          <Text style={[styles.sectionLabel, { color: colors.secondaryLabel, marginTop: 10 }]}>
            쉬는 날
          </Text>
          <View style={styles.goalRow}>
            {REST_DAY_ORDER.map(({ day, label }) => {
              const selected = restDays.includes(day);
              return (
                <Pressable
                  key={day}
                  onPress={() => toggleRestDay(day)}
                  accessibilityRole="button"
                  accessibilityLabel={`${label}요일 쉬기`}
                  accessibilityState={{ selected }}
                  style={[
                    styles.goalChip,
                    { backgroundColor: selected ? colors.label : colors.fill },
                  ]}
                >
                  <Text
                    style={[
                      styles.goalChipText,
                      { color: selected ? colors.background : colors.secondaryLabel },
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[styles.restHint, { color: colors.tertiaryLabel }]}>
            {restDays.length === 0
              ? '쉬는 요일을 고르면 그날은 진행률·연속 기록·알림에서 빠져요.'
              : '고른 요일엔 안 해도 연속 기록이 이어지고 알림도 쉬어요.'}
          </Text>

          {/* 건강 앱 연동 (iOS) */}
          {showHealth ? (
            <>
              <Text style={[styles.sectionLabel, { color: colors.secondaryLabel, marginTop: 10 }]}>
                건강 앱으로 자동 완료
              </Text>
              <View style={styles.healthRow}>
                {[null, ...HEALTH_METRICS].map((item) => {
                  const key = item?.key ?? null;
                  const selected = (health?.metric ?? null) === key;
                  return (
                    <Pressable
                      key={key ?? 'off'}
                      onPress={() => pickHealthMetric(key)}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      style={[
                        styles.healthChip,
                        { backgroundColor: selected ? colors.label : colors.fill },
                      ]}
                    >
                      <Text
                        style={[
                          styles.goalChipText,
                          { color: selected ? colors.background : colors.secondaryLabel },
                        ]}
                      >
                        {item ? (
                          <>
                            <Text style={emojiFont()}>{item.emoji}</Text> {item.label}
                          </>
                        ) : (
                          '안 씀'
                        )}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {health && healthInfo ? (
                <>
                  <View style={[styles.targetCard, { backgroundColor: colors.fill }]}>
                    <Pressable
                      onPress={() => changeHealthGoal(-1)}
                      disabled={health.goal <= healthInfo.step}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel="건강 목표 줄이기"
                      style={({ pressed }) => [
                        styles.targetStep,
                        {
                          backgroundColor: colors.surface,
                          opacity: health.goal <= healthInfo.step ? 0.35 : pressed ? 0.6 : 1,
                        },
                      ]}
                    >
                      <Text style={[styles.targetStepText, { color: colors.label }]}>−</Text>
                    </Pressable>
                    <View style={styles.targetValue}>
                      <Text style={[styles.targetNumber, { color: colors.label }]}>
                        {health.goal.toLocaleString('ko-KR')}
                      </Text>
                      <Text style={[styles.targetUnit, { color: colors.secondaryLabel }]}>
                        {healthInfo.unit} 이상
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => changeHealthGoal(1)}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel="건강 목표 늘리기"
                      style={({ pressed }) => [
                        styles.targetStep,
                        { backgroundColor: colors.surface, opacity: pressed ? 0.6 : 1 },
                      ]}
                    >
                      <Text style={[styles.targetStepText, { color: colors.label }]}>+</Text>
                    </Pressable>
                  </View>
                  <View style={styles.goalRow}>
                    {healthInfo.presets.map((preset) => {
                      const selected = preset === health.goal;
                      return (
                        <Pressable
                          key={preset}
                          onPress={() => setHealth({ ...health, goal: preset })}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          style={[
                            styles.goalChip,
                            { backgroundColor: selected ? colors.label : colors.fill },
                          ]}
                        >
                          <Text
                            style={[
                              styles.goalChipText,
                              { color: selected ? colors.background : colors.secondaryLabel },
                            ]}
                          >
                            {preset.toLocaleString('ko-KR')}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              ) : null}
              {healthError ? (
                <Text style={[styles.restHint, { color: colors.danger }]}>
                  건강 앱 연결 실패: {healthError}
                </Text>
              ) : null}
              <Text style={[styles.restHint, { color: colors.tertiaryLabel }]}>
                {health && healthInfo
                  ? `건강 앱의 오늘 ${healthInfo.label}이(가) ${health.goal.toLocaleString('ko-KR')}${healthInfo.unit}을 넘으면 앱을 열 때 자동으로 체크돼요.`
                  : '걷기·운동·물·스트레칭 루틴을 건강 앱 기록으로 자동 체크할 수 있어요.'}
              </Text>
            </>
          ) : null}

          {/* 알림 */}
          <View style={[styles.sectionRow, { marginTop: 10 }]}>
            <Text style={[styles.sectionLabel, { color: colors.secondaryLabel }]}>알림</Text>
            <Switch
              value={reminderTime !== null}
              onValueChange={toggleReminder}
              accessibilityLabel="매일 알림"
              trackColor={{ true: colors.tint, false: colors.fill }}
            />
          </View>
          {reminderTime ? (
            <>
              <View style={styles.timeRow}>
                <Pressable
                  onPress={() => setReminderTime(shiftTime(reminderTime, -10))}
                  accessibilityRole="button"
                  accessibilityLabel="10분 앞당기기"
                  hitSlop={6}
                  style={[styles.timeStep, { backgroundColor: colors.fill }]}
                >
                  <Text style={[styles.timeStepText, { color: colors.label }]}>−</Text>
                </Pressable>
                <Pressable
                  onPress={() => setReminderTime(shiftTime(reminderTime, 60))}
                  accessibilityRole="button"
                  accessibilityLabel="한 시간 늦추기"
                  accessibilityHint="누를 때마다 한 시간씩 늦춰요"
                  style={styles.timeValueArea}
                >
                  <Text style={[styles.timeValue, { color: colors.label }]}>
                    {formatReminderTime(reminderTime)}
                  </Text>
                  <Text style={[styles.timeHint, { color: colors.tertiaryLabel }]}>
                    누르면 1시간씩 · ± 는 10분씩
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setReminderTime(shiftTime(reminderTime, 10))}
                  accessibilityRole="button"
                  accessibilityLabel="10분 늦추기"
                  hitSlop={6}
                  style={[styles.timeStep, { backgroundColor: colors.fill }]}
                >
                  <Text style={[styles.timeStepText, { color: colors.label }]}>+</Text>
                </Pressable>
              </View>
              <View style={styles.goalRow}>
                {REMINDER_PRESETS.map((preset) => {
                  const selected = preset === reminderTime;
                  return (
                    <Pressable
                      key={preset}
                      onPress={() => setReminderTime(preset)}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      style={[
                        styles.goalChip,
                        { backgroundColor: selected ? colors.label : colors.fill },
                      ]}
                    >
                      <Text
                        style={[
                          styles.goalChipText,
                          { color: selected ? colors.background : colors.secondaryLabel },
                        ]}
                      >
                        {formatReminderTime(preset)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={[styles.keyboardHint, { color: colors.tertiaryLabel }]}>
                그날 이미 완료했으면 울리지 않아요.
              </Text>
            </>
          ) : reminderNote ? (
            <Text style={[styles.keyboardHint, { color: colors.danger }]}>{reminderNote}</Text>
          ) : null}

          {/* 하루 목표 횟수 */}
          <Text style={[styles.sectionLabel, { color: colors.secondaryLabel, marginTop: 10 }]}>
            하루 목표 횟수
          </Text>
          <SegmentedControl
            segments={TARGET_SEGMENTS}
            value={dailyTarget === null ? 'off' : targetMode}
            onChange={(key) => {
              if (key === 'off') {
                setDailyTarget(null);
                return;
              }
              setTargetMode(key);
              if (dailyTarget === null) setDailyTarget(key === 'atMost' ? 1 : 2);
            }}
          />
          {dailyTarget !== null ? (
            <View style={[styles.targetCard, { backgroundColor: colors.fill }]}>
              <Pressable
                onPress={() => setDailyTarget(Math.max(1, dailyTarget - 1))}
                disabled={dailyTarget <= 1}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="목표 횟수 줄이기"
                style={({ pressed }) => [
                  styles.targetStep,
                  {
                    backgroundColor: colors.surface,
                    opacity: dailyTarget <= 1 ? 0.35 : pressed ? 0.6 : 1,
                  },
                ]}
              >
                <Text style={[styles.targetStepText, { color: colors.label }]}>−</Text>
              </Pressable>
              <View style={styles.targetValue}>
                <Text style={[styles.targetNumber, { color: colors.label }]}>{dailyTarget}</Text>
                <Text style={[styles.targetUnit, { color: colors.secondaryLabel }]}>
                  회 {targetMode === 'atMost' ? '이하' : '이상'}
                </Text>
              </View>
              <Pressable
                onPress={() => setDailyTarget(Math.min(20, dailyTarget + 1))}
                disabled={dailyTarget >= 20}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="목표 횟수 늘리기"
                style={({ pressed }) => [
                  styles.targetStep,
                  {
                    backgroundColor: colors.surface,
                    opacity: dailyTarget >= 20 ? 0.35 : pressed ? 0.6 : 1,
                  },
                ]}
              >
                <Text style={[styles.targetStepText, { color: colors.label }]}>+</Text>
              </Pressable>
            </View>
          ) : null}
          {dailyTarget !== null ? (
            <View style={styles.goalRow}>
              {TARGET_PRESETS.map((preset) => {
                const selected = preset === dailyTarget;
                return (
                  <Pressable
                    key={preset}
                    onPress={() => setDailyTarget(preset)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${preset}회`}
                    style={[
                      styles.goalChip,
                      { backgroundColor: selected ? colors.label : colors.fill },
                    ]}
                  >
                    <Text
                      style={[
                        styles.goalChipText,
                        { color: selected ? colors.background : colors.secondaryLabel },
                      ]}
                    >
                      {preset}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          <Text style={[styles.keyboardHint, { color: colors.tertiaryLabel }]}>
            {dailyTarget === null
              ? '누를 때마다 1회씩 세고 싶다면 골라 주세요 (예: 물 8잔 이상, 커피 1잔 이하).'
              : targetMode === 'atLeast'
                ? `하루 ${dailyTarget}회 채우면 달성, 더 할수록 달성률 칸이 진해져요. 못 채운 날은 빨간 표시가 남아요.`
                : `하루 ${dailyTarget}회까지는 달성(안 한 날 포함), 넘기면 빨간 실패 표시로 바뀌어요.`}
          </Text>

          {/* 수치 기록 단위 */}
          <Text style={[styles.sectionLabel, { color: colors.secondaryLabel, marginTop: 10 }]}>
            수치 기록 (선택)
          </Text>
          <View style={styles.goalRow}>
            {UNIT_PRESETS.map((preset) => {
              const selected = preset === unit;
              return (
                <Pressable
                  key={preset}
                  onPress={() => setUnit(selected ? '' : preset)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`단위 ${preset}`}
                  style={[
                    styles.goalChip,
                    { backgroundColor: selected ? colors.label : colors.fill },
                  ]}
                >
                  <Text
                    style={[
                      styles.goalChipText,
                      { color: selected ? colors.background : colors.secondaryLabel },
                    ]}
                  >
                    {preset}
                  </Text>
                </Pressable>
              );
            })}
            <TextInput
              value={UNIT_PRESETS.includes(unit) ? '' : unit}
              onChangeText={(text) => setUnit(text.replace(/\s/g, '').slice(0, 6))}
              placeholder="직접"
              placeholderTextColor={colors.tertiaryLabel}
              maxLength={6}
              accessibilityLabel="단위 직접 입력"
              style={[
                styles.goalChip,
                styles.unitInput,
                {
                  backgroundColor:
                    unit && !UNIT_PRESETS.includes(unit) ? colors.tintSoft : colors.fill,
                  color: colors.label,
                },
              ]}
            />
          </View>
          <Text style={[styles.keyboardHint, { color: colors.tertiaryLabel }]}>
            {unit
              ? `루틴을 길게 눌러 그날 몇 ${unit} 했는지 남길 수 있어요.`
              : '단위를 고르면 루틴을 길게 눌러 그날의 수치(몇 잔·몇 쪽)를 남길 수 있어요.'}
          </Text>

          {/* 오늘 화면 미리보기 */}
          <Text style={[styles.sectionLabel, { color: colors.secondaryLabel, marginTop: 10 }]}>
            오늘 화면 미리보기
          </Text>
          <View style={[styles.previewRow, { borderBottomColor: colors.separator }]}>
            <Text style={[styles.previewEmoji, emojiFont()]}>{emoji}</Text>
            <View style={styles.previewText}>
              <Text
                numberOfLines={1}
                style={[
                  styles.previewTitle,
                  { color: trimmedTitle ? colors.label : colors.tertiaryLabel },
                ]}
              >
                {trimmedTitle || '이름을 입력해 주세요'}
              </Text>
              <Text style={[styles.previewSub, { color: colors.tertiaryLabel }]}>
                {weeklyGoal >= 7 ? '매일' : `주 ${weeklyGoal}회`} · 주간 목표
              </Text>
            </View>
            <View style={[styles.previewCheck, { borderColor: emojiColor, borderWidth: 1.5 }]} />
          </View>

          {editing ? (
            <Pressable
              onPress={handleDelete}
              style={styles.deleteButton}
              accessibilityRole="button"
            >
              <Text style={[styles.deleteText, { color: colors.danger }]}>루틴 삭제</Text>
            </Pressable>
          ) : null}
        </ScrollView>

        {/* 하단 고정 저장 — 화면에서 유일한 저장 버튼 */}
        <View
          style={[
            styles.footer,
            {
              paddingBottom: insets.bottom + 10,
              borderTopColor: colors.separator,
              backgroundColor: colors.background,
            },
          ]}
        >
          {error ? (
            <Text
              style={[styles.errorText, { color: colors.danger }]}
              accessibilityLiveRegion="polite"
            >
              {error}
            </Text>
          ) : null}
          <PrimaryButton
            label={editing ? '수정 저장' : '루틴 저장'}
            onPress={handleSave}
            accessibilityLabel={editing ? '수정 저장' : '루틴 저장'}
            height={52}
          />
        </View>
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

/** 쉬는 날 칩 — 월요일부터 (값은 Date.getDay: 0=일) */
const REST_DAY_ORDER = [
  { day: 1, label: '월' },
  { day: 2, label: '화' },
  { day: 3, label: '수' },
  { day: 4, label: '목' },
  { day: 5, label: '금' },
  { day: 6, label: '토' },
  { day: 0, label: '일' },
];

const styles = StyleSheet.create({
  healthRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  healthChip: {
    // 다른 칩(주간 목표·쉬는 날)과 같은 높이
    height: 36,
    paddingHorizontal: 11,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restHint: {
    fontSize: 12,
    marginTop: 6,
    lineHeight: 17,
  },
  root: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SCREEN_PADDING,
    paddingBottom: 8,
  },
  headerButton: {
    minWidth: 44,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerButtonText: {
    fontSize: 14.5,
    fontWeight: '600',
    letterSpacing: -0.2,
    lineHeight: 19,
    textAlign: 'center',
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.3,
    lineHeight: 20,
    textAlign: 'center',
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 4,
    paddingBottom: 28,
    gap: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 56,
    borderBottomWidth: StyleSheet.hairlineWidth * 2,
  },
  inputEmoji: {
    width: 40,
    height: 44,
    fontSize: 24,
    fontWeight: '400',
    paddingVertical: 0,
    paddingHorizontal: 0,
    textAlign: 'center',
    textAlignVertical: 'center',
  },
  keyboardHint: {
    fontSize: 11,
    fontWeight: '500',
    lineHeight: 15,
  },
  input: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: -0.3,
    paddingVertical: 0,
  },
  clearButtonArea: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearButton: {
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 18,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  sectionAction: {
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexWrap: 'wrap',
    minHeight: 42,
  },
  emptyHint: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  suggestChip: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestEmoji: {
    fontSize: 20,
    lineHeight: 26,
    textAlign: 'center',
  },
  rankDot: {
    position: 'absolute',
    bottom: 4,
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
  emojiMore: {
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 22,
  },
  emojiChoice: {
    fontSize: 18,
    lineHeight: 24,
    textAlign: 'center',
  },
  goalRow: {
    flexDirection: 'row',
    gap: 5,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  timeStep: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeStepText: {
    fontSize: 20,
    fontWeight: '500',
    lineHeight: 24,
  },
  timeValueArea: {
    flex: 1,
    alignItems: 'center',
  },
  timeValue: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  timeHint: {
    marginTop: 2,
    fontSize: 11,
  },
  unitInput: {
    textAlign: 'center',
    fontSize: 12.5,
    fontWeight: '700',
    paddingVertical: 0,
  },
  targetCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 10,
    marginTop: 8,
  },
  targetStep: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  targetStepText: { fontSize: 24, fontWeight: '500', lineHeight: 28 },
  targetValue: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: 4,
  },
  targetNumber: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  targetUnit: { fontSize: 15, fontWeight: '600' },
  goalChip: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    lineHeight: 17,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 56,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  previewEmoji: {
    width: 22,
    fontSize: 17,
    lineHeight: 22,
    textAlign: 'center',
  },
  previewText: {
    flex: 1,
    gap: 2,
  },
  previewTitle: {
    fontSize: 15.5,
    fontWeight: '500',
    letterSpacing: -0.3,
    lineHeight: 20,
  },
  previewSub: {
    fontSize: 11,
    fontWeight: '500',
    lineHeight: 15,
  },
  previewCheck: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
  },
  deleteButton: {
    marginTop: 20,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: {
    fontSize: 13.5,
    fontWeight: '600',
    lineHeight: 18,
    textAlign: 'center',
  },
  footer: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 10,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
    textAlign: 'center',
  },
});

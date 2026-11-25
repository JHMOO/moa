import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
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

import { routinePointColor } from '../constants/emojiPalette';
import { EMOJI_CHOICES, WEEKLY_GOAL_OPTIONS } from '../constants/routines';
import type { RoutineDraft } from '../hooks/useRoutineStore';
import type { Routine } from '../models/types';
import { SCREEN_PADDING, useTheme } from '../theme';
import { suggestEmojis } from '../utils/emoji';
import { lastEmoji } from '../utils/emojiText';
import { PrimaryButton } from './PrimaryButton';

interface AddRoutineSheetProps {
  visible: boolean;
  /** 수정 중이면 그 루틴, 새로 만들 때는 null */
  editing: Routine | null;
  onClose: () => void;
  onSubmit: (draft: RoutineDraft) => void;
  onDelete: (routineId: string) => void;
}

const DEFAULT_EMOJI = '💧';
const DEFAULT_GOAL = 7;

/**
 * 루틴 추가/수정 시트 — 심플한 전체 화면 모달.
 *
 * - 저장은 **화면 아래 고정 버튼**과 상단 '저장' 두 곳 (스크롤·키보드와 무관하게 같은 자리)
 * - 스크롤뷰는 `keyboardShouldPersistTaps="always"` — 키보드가 올라온 상태의 첫 탭도 먹힌다
 * - `pageSheet` 대신 전체 화면 Modal — iOS 시트의 터치 가로채기를 피한다
 * - 연타로 루틴이 두 번 추가되지 않도록 제출 잠금
 */
export function AddRoutineSheet({
  visible,
  editing,
  onClose,
  onSubmit,
  onDelete,
}: AddRoutineSheetProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const [emoji, setEmoji] = useState(DEFAULT_EMOJI);
  /** 이모지 입력칸에 보이는 글자 — 이모지 한 덩어리만 유지된다 */
  const [emojiInput, setEmojiInput] = useState(DEFAULT_EMOJI);
  const [title, setTitle] = useState('');
  const [weeklyGoal, setWeeklyGoal] = useState<number>(DEFAULT_GOAL);
  /** 사용자가 직접 이모지를 골랐는지 — 고른 뒤에는 자동 추천이 덮어쓰지 않는다. */
  const [emojiPickedByUser, setEmojiPickedByUser] = useState(false);
  const submittingRef = useRef(false);

  // 시트가 열릴 때마다 새 값 또는 수정할 값으로 초기화
  useEffect(() => {
    if (!visible) return;
    submittingRef.current = false;
    setEmoji(editing?.emoji ?? DEFAULT_EMOJI);
    setEmojiInput(editing?.emoji ?? DEFAULT_EMOJI);
    setTitle(editing?.title ?? '');
    setWeeklyGoal(editing?.weeklyGoal ?? DEFAULT_GOAL);
    setEmojiPickedByUser(editing !== null);
  }, [visible, editing]);

  // 이모지가 바뀌면(추천·목록 선택·수정 열기) 입력칸도 같은 값으로 맞춘다.
  useEffect(() => {
    setEmojiInput(emoji);
  }, [emoji]);

  // 키보드로 들어온 글자에서 마지막 이모지 한 덩어리만 남긴다.
  // 한글·영문처럼 이모지가 아닌 글자는 슬롯에 남기지 않는다.
  useEffect(() => {
    if (emojiInput === emoji) return;
    const found = lastEmoji(emojiInput);
    if (found) {
      setEmojiPickedByUser(true);
      setEmoji(found);
      setEmojiInput(found);
      return;
    }
    setEmojiInput(emoji);
  }, [emojiInput, emoji]);

  const trimmedTitle = title.trim();
  const canSubmit = trimmedTitle.length > 0;
  const suggestions = useMemo(() => suggestEmojis(title), [title]);

  // 이름을 입력하는 동안, 아직 직접 고르지 않았다면 1순위 추천을 자동 선택
  useEffect(() => {
    if (emojiPickedByUser) return;
    if (suggestions.length === 0) return;
    setEmoji(suggestions[0]);
  }, [suggestions, emojiPickedByUser]);

  const selectEmoji = (next: string) => {
    setEmojiPickedByUser(true);
    setEmoji(next);
  };

  const useSuggestionMode = () => {
    setEmojiPickedByUser(false);
    if (suggestions.length > 0) setEmoji(suggestions[0]);
  };

  const handleSubmit = () => {
    if (submittingRef.current) return;
    const nextTitle = title.trim();
    if (!nextTitle) {
      Keyboard.dismiss();
      return;
    }
    submittingRef.current = true;
    Keyboard.dismiss();
    onSubmit({ title: nextTitle, emoji, weeklyGoal });
    onClose();
  };

  const handleDelete = () => {
    if (!editing) return;
    Alert.alert(
      '루틴을 삭제할까요?',
      `'${editing.title}'과 지금까지의 완료 기록이 함께 사라져요.`,
      [
        { text: '취소', style: 'cancel' },
        {
          text: '삭제',
          style: 'destructive',
          onPress: () => {
            onDelete(editing.id);
            onClose();
          },
        },
      ],
    );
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
      >
        {/* 헤더 */}
        <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="취소"
            hitSlop={12}
            style={styles.headerButton}
          >
            <Text style={[styles.headerButtonText, { color: colors.secondaryLabel }]}>
              취소
            </Text>
          </Pressable>

          <Text style={[styles.headerTitle, { color: colors.label }]}>
            {editing ? '루틴 수정' : '새 루틴'}
          </Text>

          <Pressable
            onPress={handleSubmit}
            disabled={!canSubmit}
            accessibilityRole="button"
            accessibilityLabel="저장"
            accessibilityState={{ disabled: !canSubmit }}
            hitSlop={12}
            style={styles.headerButton}
          >
            <Text
              style={[
                styles.headerButtonText,
                {
                  color: canSubmit ? colors.tint : colors.tertiaryLabel,
                  fontWeight: '700',
                },
              ]}
            >
              저장
            </Text>
          </Pressable>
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
              onChangeText={setEmojiInput}
              selectTextOnFocus
              maxLength={40}
              accessibilityLabel="루틴 이모지 직접 입력"
              accessibilityHint="아이폰 이모지 키보드로 어떤 이모지든 입력할 수 있어요."
              style={[styles.inputEmoji, { color: colors.label }]}
            />
            <TextInput
              value={title}
              onChangeText={setTitle}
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
            <Text style={[styles.sectionLabel, { color: colors.secondaryLabel }]}>
              추천 이모지
            </Text>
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
                    <Text style={styles.suggestEmoji}>{candidate}</Text>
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
          <View style={styles.emojiGrid}>
            {EMOJI_CHOICES.map((choice) => {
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
                    {
                      backgroundColor: selected ? colors.tintSoft : colors.fill,
                      borderColor: selected ? colors.tint : 'transparent',
                    },
                  ]}
                >
                  <Text style={styles.emojiChoice}>{choice}</Text>
                </Pressable>
              );
            })}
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

          {/* 오늘 화면 미리보기 */}
          <Text style={[styles.sectionLabel, { color: colors.secondaryLabel, marginTop: 10 }]}>
            오늘 화면 미리보기
          </Text>
          <View style={[styles.previewRow, { borderBottomColor: colors.separator }]}>
            <Text style={styles.previewEmoji}>{emoji}</Text>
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
            <View style={[styles.previewCheck, { borderColor: colors.hairline }]} />
          </View>

          {editing ? (
            <Pressable onPress={handleDelete} style={styles.deleteButton} accessibilityRole="button">
              <Text style={[styles.deleteText, { color: colors.danger }]}>루틴 삭제</Text>
            </Pressable>
          ) : null}
        </ScrollView>

        {/* 하단 고정 저장 — 스크롤·키보드와 상관없이 항상 같은 자리 */}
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
          <PrimaryButton
            label={editing ? '수정 저장' : '루틴 저장'}
            onPress={handleSubmit}
            disabled={!canSubmit}
            height={52}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
    justifyContent: 'center',
  },
  headerButtonText: {
    fontSize: 14.5,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.3,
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
  clearButton: {
    fontSize: 14,
    fontWeight: '700',
    paddingHorizontal: 2,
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
    gap: 5,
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
  },
  goalRow: {
    flexDirection: 'row',
    gap: 5,
  },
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
  },
  previewSub: {
    fontSize: 11,
    fontWeight: '500',
  },
  previewCheck: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
  },
  deleteButton: {
    marginTop: 20,
    alignItems: 'center',
    paddingVertical: 12,
  },
  deleteText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  footer: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});

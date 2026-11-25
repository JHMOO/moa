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

import { EMOJI_CHOICES, WEEKLY_GOAL_OPTIONS } from '../constants/routines';
import { routinePointColor, withAlpha } from '../constants/emojiPalette';
import type { Routine } from '../models/types';
import { RADIUS, useTheme } from '../theme';
import type { RoutineDraft } from '../hooks/useRoutineStore';
import { suggestEmojis } from '../utils/emoji';
import { GlassBackdrop, GlassSurface } from './Glass';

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
 * 루틴 추가/수정 시트.
 *
 * 저장 버튼이 안 눌리던 문제를 없애기 위해 구조를 바꿨다.
 *  - 저장은 **화면 아래 고정(footer) 큰 버튼**이 기본. 스크롤·키보드와 무관하게 항상 같은 자리.
 *  - 상단 헤더에도 저장을 두지만, footer가 있으므로 헤더 터치가 빗나가도 저장할 수 있다.
 *  - 스크롤뷰는 `keyboardShouldPersistTaps="always"` — 키보드가 올라온 상태의 첫 탭도 먹히지 않는다.
 *  - `pageSheet` 대신 전체 화면 Modal — iOS 시트 프레젠테이션의 터치 가로채기/그랩 영역을 피한다.
 *  - 연타로 루틴이 두 번 추가되지 않도록 제출 잠금.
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
    setTitle(editing?.title ?? '');
    setWeeklyGoal(editing?.weeklyGoal ?? DEFAULT_GOAL);
    // 수정할 때는 저장된 이모지를 그대로 존중한다.
    setEmojiPickedByUser(editing !== null);
  }, [visible, editing]);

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
        <GlassBackdrop />
        {/* 헤더 */}
        <View style={[styles.header, { paddingTop: insets.top + 4 }]}>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="취소"
            hitSlop={10}
            style={({ pressed }) => [
              styles.headerButton,
              { backgroundColor: pressed ? colors.tintSoft : colors.glassFill, borderColor: colors.glassBorder },
            ]}
          >
            <Text style={[styles.headerButtonText, { color: colors.label }]}>취소</Text>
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
            hitSlop={10}
            style={({ pressed }) => [
              styles.headerButton,
              {
                backgroundColor: canSubmit
                  ? pressed
                    ? colors.tintSoft
                    : withAlpha(colors.tint, 0.18)
                  : colors.glassFill,
                borderColor: canSubmit ? withAlpha(colors.tint, 0.5) : colors.glassBorder,
              },
            ]}
          >
            <Text
              style={[
                styles.headerButtonText,
                { color: canSubmit ? colors.tint : colors.tertiaryLabel, fontWeight: '800' },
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
          {/* 이름 */}
          <Text style={[styles.sectionLabel, { color: colors.secondaryLabel }]}>이름</Text>
          <View
            style={[
              styles.inputWrap,
              {
                backgroundColor: colors.glassFill,
                borderColor: title.length > 0 ? withAlpha(emojiColor, 0.5) : colors.hairline,
              },
            ]}
          >
            <Text style={styles.inputEmoji}>{emoji}</Text>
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
                hitSlop={8}
              >
                <Text style={[styles.clearButton, { color: colors.tertiaryLabel }]}>✕</Text>
              </Pressable>
            ) : null}
          </View>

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
                const candidateColor = routinePointColor({ id: 'suggestion', emoji: candidate });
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
                        backgroundColor: selected
                          ? withAlpha(candidateColor, 0.24)
                          : colors.glassFill,
                        borderColor: selected ? candidateColor : colors.hairline,
                        borderWidth: selected ? 1.8 : 1,
                      },
                    ]}
                  >
                    <Text style={styles.suggestEmoji}>{candidate}</Text>
                    {index === 0 ? (
                      <View style={[styles.rankDot, { backgroundColor: candidateColor }]} />
                    ) : null}
                  </Pressable>
                );
              })
            )}
          </View>

          {/* 전체 이모지 */}
          <Text style={[styles.sectionLabel, { color: colors.secondaryLabel, marginTop: 4 }]}>
            전체 이모지
          </Text>
          <View style={styles.emojiGrid}>
            {EMOJI_CHOICES.map((choice) => {
              const selected = choice === emoji;
              const choiceColor = routinePointColor({ id: 'grid', emoji: choice });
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
                      backgroundColor: selected ? withAlpha(choiceColor, 0.24) : colors.glassFill,
                      borderColor: selected ? choiceColor : 'transparent',
                      borderWidth: selected ? 1.8 : 1,
                    },
                  ]}
                >
                  <Text style={styles.emojiChoice}>{choice}</Text>
                </Pressable>
              );
            })}
          </View>

          {/* 주간 목표 */}
          <Text style={[styles.sectionLabel, { color: colors.secondaryLabel, marginTop: 4 }]}>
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
                    {
                      backgroundColor: selected ? colors.tint : colors.glassFill,
                      borderColor: selected ? colors.tint : colors.hairline,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.goalChipText,
                      { color: selected ? '#FFFFFF' : colors.label },
                    ]}
                  >
                    {option === 7 ? '매일' : option}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {editing ? (
            <Pressable onPress={handleDelete} style={styles.deleteButton} accessibilityRole="button">
              <Text style={[styles.deleteText, { color: colors.danger }]}>루틴 삭제</Text>
            </Pressable>
          ) : null}

          {/* 저장하면 오늘 화면에서 어떻게 보일지 미리 보여준다 */}
          <Text style={[styles.sectionLabel, { color: colors.secondaryLabel, marginTop: 4 }]}>
            오늘 화면 미리보기
          </Text>
          <View
            style={[
              styles.previewCard,
              { backgroundColor: colors.glassFill, borderColor: colors.hairline },
            ]}
          >
            <View style={[styles.previewAccent, { backgroundColor: emojiColor }]} />
            <View
              style={[
                styles.previewEmoji,
                {
                  backgroundColor: withAlpha(emojiColor, 0.16),
                  borderColor: withAlpha(emojiColor, 0.34),
                },
              ]}
            >
              <Text style={styles.previewEmojiText}>{emoji}</Text>
            </View>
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
              <Text style={[styles.previewSub, { color: colors.secondaryLabel }]}>
                <Text style={{ color: emojiColor, fontWeight: '700' }}>0 / {weeklyGoal}회</Text>
                {' · '}
                {weeklyGoal >= 7 ? '매일' : `주 ${weeklyGoal}회`}
              </Text>
            </View>
            <View style={[styles.previewCheck, { borderColor: colors.hairline }]} />
          </View>
        </ScrollView>

        {/* 하단 고정 저장 — 스크롤·키보드와 상관없이 항상 같은 자리 */}
        <GlassSurface
          radius={0}
          intensity={40}
          strong
          flat
          contentStyle={[styles.footer, { paddingBottom: insets.bottom + 10 }]}
        >
          <Pressable
            onPress={handleSubmit}
            disabled={!canSubmit}
            accessibilityRole="button"
            accessibilityLabel="저장"
            accessibilityState={{ disabled: !canSubmit }}
            style={({ pressed }) => [
              styles.saveButton,
              {
                backgroundColor: canSubmit
                  ? pressed
                    ? withAlpha(colors.tint, 0.8)
                    : colors.tint
                  : colors.track,
              },
            ]}
          >
            <Text
              style={[
                styles.saveButtonText,
                { color: canSubmit ? '#FFFFFF' : colors.tertiaryLabel },
              ]}
            >
              {editing ? '수정 저장' : '루틴 저장'}
            </Text>
          </Pressable>
          {!canSubmit ? (
            <Text style={[styles.footerHint, { color: colors.tertiaryLabel }]}>
              이름을 입력하면 저장할 수 있어요
            </Text>
          ) : null}
        </GlassSurface>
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
    paddingHorizontal: 14,
    paddingBottom: 6,
    gap: 8,
  },
  headerButton: {
    minWidth: 56,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth * 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerButtonText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 7,
  },
  sectionLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 3,
  },
  sectionAction: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 48,
    paddingHorizontal: 12,
    borderRadius: RADIUS.row,
    borderWidth: 1.2,
  },
  inputEmoji: {
    fontSize: 20,
  },
  input: {
    flex: 1,
    fontSize: 16.5,
    fontWeight: '600',
    paddingVertical: 0,
  },
  clearButton: {
    fontSize: 14,
    fontWeight: '700',
    paddingHorizontal: 2,
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  emptyHint: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  suggestChip: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestEmoji: {
    fontSize: 20,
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
    gap: 5,
  },
  emojiCell: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiChoice: {
    fontSize: 17,
  },
  goalRow: {
    flexDirection: 'row',
    gap: 5,
  },
  goalChip: {
    flex: 1,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  deleteButton: {
    marginTop: 12,
    alignItems: 'center',
    paddingVertical: 10,
  },
  deleteText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADIUS.row,
    borderWidth: 1,
  },
  previewAccent: {
    width: 3,
    height: 24,
    borderRadius: 2,
  },
  previewEmoji: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewEmojiText: {
    fontSize: 16,
  },
  previewText: {
    flex: 1,
    gap: 1,
  },
  previewTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    letterSpacing: -0.25,
  },
  previewSub: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  previewCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.6,
  },
  footer: {
    paddingHorizontal: 14,
    paddingTop: 8,
    gap: 4,
  },
  saveButton: {
    height: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  footerHint: {
    fontSize: 10.5,
    fontWeight: '600',
    textAlign: 'center',
  },
});

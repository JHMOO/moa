import { useEffect, useState } from 'react';
import {
  Alert,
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
import type { Routine } from '../models/types';
import { RADIUS, type ThemeColors } from '../theme';
import type { RoutineDraft } from '../hooks/useRoutineStore';

interface AddRoutineSheetProps {
  visible: boolean;
  /** 수정 중이면 그 루틴, 새로 만들 때는 null */
  editing: Routine | null;
  colors: ThemeColors;
  onClose: () => void;
  onSubmit: (draft: RoutineDraft) => void;
  onDelete: (routineId: string) => void;
}

const DEFAULT_EMOJI = '💧';
const DEFAULT_GOAL = 7;

/**
 * 루틴 추가/수정 시트 (iOS 페이지 시트).
 * 이모지 선택 · 이름 입력 · 주간 목표(1~7회)를 한 화면에서 정한다.
 */
export function AddRoutineSheet({
  visible,
  editing,
  colors,
  onClose,
  onSubmit,
  onDelete,
}: AddRoutineSheetProps) {
  const insets = useSafeAreaInsets();
  const [emoji, setEmoji] = useState(DEFAULT_EMOJI);
  const [title, setTitle] = useState('');
  const [weeklyGoal, setWeeklyGoal] = useState<number>(DEFAULT_GOAL);

  // 시트가 열릴 때마다 새 값 또는 수정할 값으로 초기화
  useEffect(() => {
    if (!visible) return;
    setEmoji(editing?.emoji ?? DEFAULT_EMOJI);
    setTitle(editing?.title ?? '');
    setWeeklyGoal(editing?.weeklyGoal ?? DEFAULT_GOAL);
  }, [visible, editing]);

  const trimmedTitle = title.trim();
  const canSubmit = trimmedTitle.length > 0;

  const handleSubmit = () => {
    if (!canSubmit) return;
    onSubmit({ title: trimmedTitle, emoji, weeklyGoal });
    onClose();
  };

  const handleDelete = () => {
    if (!editing) return;
    Alert.alert(
      '루틴을 삭제할까요?',
      `'${editing.title}'과 이번 주까지의 완료 기록이 함께 사라져요.`,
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

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: colors.background }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.header, { borderBottomColor: colors.separator }]}>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button">
            <Text style={[styles.headerAction, { color: colors.tint }]}>취소</Text>
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.label }]}>
            {editing ? '루틴 수정' : '새 루틴'}
          </Text>
          <Pressable
            onPress={handleSubmit}
            disabled={!canSubmit}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canSubmit }}
          >
            <Text
              style={[
                styles.headerAction,
                styles.headerSave,
                { color: canSubmit ? colors.tint : colors.tertiaryLabel },
              ]}
            >
              저장
            </Text>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + 32 },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={[styles.sectionLabel, { color: colors.secondaryLabel }]}>
            이모지
          </Text>
          <View style={styles.emojiGrid}>
            {EMOJI_CHOICES.map((choice) => {
              const selected = choice === emoji;
              return (
                <Pressable
                  key={choice}
                  onPress={() => setEmoji(choice)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`이모지 ${choice}`}
                  style={[
                    styles.emojiCell,
                    {
                      backgroundColor: selected ? colors.tintSoft : colors.card,
                      borderColor: selected ? colors.tint : 'transparent',
                    },
                  ]}
                >
                  <Text style={styles.emojiChoice}>{choice}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text
            style={[
              styles.sectionLabel,
              { color: colors.secondaryLabel, marginTop: 22 },
            ]}
          >
            이름
          </Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="예: 영어 스피킹 10분"
            placeholderTextColor={colors.tertiaryLabel}
            maxLength={24}
            returnKeyType="done"
            autoCorrect={false}
            style={[
              styles.input,
              { backgroundColor: colors.card, color: colors.label },
            ]}
          />

          <Text
            style={[
              styles.sectionLabel,
              { color: colors.secondaryLabel, marginTop: 22 },
            ]}
          >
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
                      backgroundColor: selected ? colors.tint : colors.card,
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
          <Text style={[styles.helpText, { color: colors.secondaryLabel }]}>
            이번 주에 몇 번 하면 목표를 채우는지 정해요. 언제든 바꿀 수 있어요.
          </Text>

          {editing ? (
            <Pressable
              onPress={handleDelete}
              style={styles.deleteButton}
              accessibilityRole="button"
            >
              <Text style={[styles.deleteText, { color: colors.danger }]}>
                루틴 삭제
              </Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  headerAction: {
    fontSize: 16,
    fontWeight: '500',
    minWidth: 44,
  },
  headerSave: {
    fontWeight: '700',
    textAlign: 'right',
  },
  content: {
    padding: 18,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 10,
  },
  emojiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  emojiCell: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiChoice: {
    fontSize: 22,
  },
  input: {
    height: 50,
    borderRadius: RADIUS.row,
    paddingHorizontal: 14,
    fontSize: 17,
    fontWeight: '500',
  },
  goalRow: {
    flexDirection: 'row',
    gap: 6,
  },
  goalChip: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalChipText: {
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  helpText: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 10,
    lineHeight: 17,
  },
  deleteButton: {
    marginTop: 36,
    alignItems: 'center',
    paddingVertical: 14,
  },
  deleteText: {
    fontSize: 16,
    fontWeight: '600',
  },
});

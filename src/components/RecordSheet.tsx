import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { emojiFont } from '../constants/emojiFont';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Routine, RoutineEntry } from '../models/types';
import { SoftBackdrop } from './SoftBackdrop';
import { useTheme } from '../theme';
import { WEEKDAY_LABELS, fromDateKey, weekdayIndex } from '../utils/date';

interface RecordSheetProps {
  routine: Routine;
  dateKey: string;
  entry: RoutineEntry | undefined;
  onSave: (entry: RoutineEntry) => void;
  /** 하루 목표 횟수가 있는 루틴 — 그날 횟수와, 저장할 때 바뀐 횟수를 넘길 곳 */
  count?: number;
  onSaveCount?: (count: number) => void;
  /** '루틴 수정' — 이름·목표·알림을 바꾸는 시트로 넘어간다 */
  onEditRoutine: () => void;
  onClose: () => void;
}

/**
 * 루틴을 길게 눌렀을 때 뜨는 기록 시트.
 * 그날 남길 메모와(루틴에 단위가 있으면) 수치를 적는다.
 * 루틴 자체를 고치는 건 아래 '루틴 수정'으로 한 번 더 들어간다.
 * App 이 열 때마다 새로 마운트하므로 입력값이 이전 열림에서 남지 않는다.
 */
export function RecordSheet({
  routine,
  dateKey,
  entry,
  onSave,
  count,
  onSaveCount,
  onEditRoutine,
  onClose,
}: RecordSheetProps) {
  const target = routine.dailyTarget;
  const [countValue, setCountValue] = useState(count ?? 0);
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const [memo, setMemo] = useState(entry?.memo ?? '');
  const [valueText, setValueText] = useState(entry?.value !== undefined ? String(entry.value) : '');
  const date = fromDateKey(dateKey);
  const unit = routine.unit;

  const numeric = Number(valueText.replace(',', '.'));
  const value = valueText.trim() && Number.isFinite(numeric) ? numeric : undefined;

  const step = (delta: number) => {
    const next = Math.max(0, Math.round(((value ?? 0) + delta) * 10) / 10);
    setValueText(next === 0 ? '' : String(next));
  };

  /**
   * 열고 닫는 움직임 — 고른 어둠 한 장이 제자리에서 서서히 나타나고 사라지며(투명도 250ms/200ms),
   * 시트만 아래에서 올라온다.
   * (예전엔 Modal 의 slide 가 어둠까지 통째로 밀어 올려, 경계가 날카로운 어두운 상자가 따라 올라왔다)
   * 두 값 모두 네이티브 드라이버이고, 서로 다른 뷰에 붙는다.
   */
  const fade = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(Dimensions.get('window').height)).current;
  const closingRef = useRef(false);
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 250,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(slide, {
        toValue: 0,
        duration: 320,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [fade, slide]);

  /** 닫는 움직임이 끝난 뒤 부른다 — 두 번 눌러도 한 번만 */
  const dismiss = (after: () => void = onClose) => {
    if (closingRef.current) return;
    closingRef.current = true;
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 0,
        duration: 200,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(slide, {
        toValue: Dimensions.get('window').height,
        duration: 240,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => after());
  };

  const save = () => {
    if (closingRef.current) return;
    if (target && onSaveCount && countValue !== (count ?? 0)) onSaveCount(countValue);
    onSave({ memo, value: unit ? value : entry?.value });
    dismiss();
  };

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={() => dismiss()}
    >
      <Animated.View pointerEvents="none" style={[styles.backdrop, { opacity: fade }]}>
        <SoftBackdrop isDark={isDark} />
      </Animated.View>
      <Pressable style={styles.backdrop} onPress={() => dismiss()} accessibilityLabel="닫기" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        pointerEvents="box-none"
      >
        <Animated.View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              paddingBottom: insets.bottom + 16,
              transform: [{ translateY: slide }],
            },
          ]}
        >
          <View style={[styles.grabber, { backgroundColor: colors.hairline }]} />
          <Text style={[styles.date, { color: colors.secondaryLabel }]}>
            {date.getMonth() + 1}월 {date.getDate()}일 {WEEKDAY_LABELS[weekdayIndex(date)]}
          </Text>
          <Text numberOfLines={1} style={[styles.title, { color: colors.label }]}>
            <Text style={emojiFont()}>{routine.emoji}</Text> {routine.title}
          </Text>

          {target ? (
            <View style={styles.valueRow}>
              <Pressable
                onPress={() => setCountValue((n) => Math.max(0, n - 1))}
                accessibilityRole="button"
                accessibilityLabel="횟수 1 줄이기"
                style={({ pressed }) => [
                  styles.stepButton,
                  { backgroundColor: colors.fill, opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <Text style={[styles.stepText, { color: colors.label }]}>−</Text>
              </Pressable>
              <View style={styles.valueBox}>
                <Text style={[styles.valueInput, { color: colors.label }]}>{countValue}</Text>
                <Text style={[styles.unit, { color: colors.secondaryLabel }]}>
                  / {target}회 {routine.targetMode === 'atMost' ? '이하' : '이상'}
                </Text>
              </View>
              <Pressable
                onPress={() => setCountValue((n) => Math.min(99, n + 1))}
                accessibilityRole="button"
                accessibilityLabel="횟수 1 늘리기"
                style={({ pressed }) => [
                  styles.stepButton,
                  { backgroundColor: colors.fill, opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <Text style={[styles.stepText, { color: colors.label }]}>+</Text>
              </Pressable>
            </View>
          ) : null}

          {unit ? (
            <View style={styles.valueRow}>
              <Pressable
                onPress={() => step(-1)}
                accessibilityRole="button"
                accessibilityLabel="1 줄이기"
                style={({ pressed }) => [
                  styles.stepButton,
                  { backgroundColor: colors.fill, opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <Text style={[styles.stepText, { color: colors.label }]}>−</Text>
              </Pressable>
              <View style={styles.valueBox}>
                <TextInput
                  value={valueText}
                  onChangeText={(text) => setValueText(text.replace(/[^0-9.,]/g, '').slice(0, 6))}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={colors.tertiaryLabel}
                  accessibilityLabel={`수치 (${unit})`}
                  style={[styles.valueInput, { color: colors.label }]}
                />
                <Text style={[styles.unit, { color: colors.secondaryLabel }]}>{unit}</Text>
              </View>
              <Pressable
                onPress={() => step(1)}
                accessibilityRole="button"
                accessibilityLabel="1 늘리기"
                style={({ pressed }) => [
                  styles.stepButton,
                  { backgroundColor: colors.fill, opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <Text style={[styles.stepText, { color: colors.label }]}>+</Text>
              </Pressable>
            </View>
          ) : null}

          <TextInput
            value={memo}
            onChangeText={setMemo}
            placeholder="메모 (예: 오늘은 퇴근길에 걸었다)"
            placeholderTextColor={colors.tertiaryLabel}
            multiline
            maxLength={200}
            style={[styles.memo, { backgroundColor: colors.fill, color: colors.label }]}
          />
          <Text style={[styles.hint, { color: colors.tertiaryLabel }]}>
            {unit
              ? '수치를 적으면 그날 완료로도 체크돼요'
              : '루틴 수정에서 단위(잔·쪽·분)를 정하면 수치도 남길 수 있어요'}
          </Text>

          <View style={styles.buttons}>
            <Pressable
              onPress={onEditRoutine}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.button,
                { backgroundColor: colors.fill, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Text style={[styles.buttonText, { color: colors.label }]}>루틴 수정</Text>
            </Pressable>
            <Pressable
              onPress={save}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.button,
                { backgroundColor: colors.label, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Text style={[styles.buttonText, { color: colors.background }]}>기록 저장</Text>
            </Pressable>
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  card: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 22,
    paddingTop: 10,
    gap: 10,
  },
  grabber: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, marginBottom: 6 },
  date: { fontSize: 13, fontWeight: '600', letterSpacing: -0.1 },
  title: { fontSize: 19, fontWeight: '700', letterSpacing: -0.4 },
  valueRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  stepButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { fontSize: 24, fontWeight: '500', lineHeight: 28 },
  valueBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: 4,
  },
  valueInput: {
    minWidth: 48,
    fontSize: 32,
    fontWeight: '700',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
  },
  unit: { fontSize: 16, fontWeight: '600' },
  memo: {
    minHeight: 84,
    maxHeight: 140,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    fontSize: 15,
    lineHeight: 21,
    textAlignVertical: 'top',
  },
  hint: { fontSize: 12, letterSpacing: -0.1 },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 6 },
  button: {
    flex: 1,
    height: 50,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontSize: 15, fontWeight: '700', letterSpacing: -0.2 },
});

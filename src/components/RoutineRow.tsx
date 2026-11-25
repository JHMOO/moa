import { Pressable, StyleSheet, Text, View } from 'react-native';

import { withAlpha } from '../constants/emojiPalette';
import type { Routine } from '../models/types';
import { useTheme } from '../theme';
import { CheckCircle } from './CheckCircle';

interface RoutineRowProps {
  routine: Routine;
  completed: boolean;
  /** 이번 주 달성 횟수 */
  weekCount: number;
  /** 이번 주 목표 */
  weekGoal: number;
  /** 오늘까지 이어진 연속 달성 일수 */
  streak: number;
  /** 루틴 포인트 컬러 (이모지 → 색) */
  color: string;
  isFirst: boolean;
  onToggle: () => void;
  onEdit: () => void;
}

/**
 * 오늘 화면의 루틴 한 줄.
 * - 행 아무 곳이나 누르면 완료/해제
 * - 길게 누르면 수정·삭제 시트
 *
 * 밀도를 위해 높이는 52pt, 대신 왼쪽 포인트 컬러 바 + 1px 구분선 + 이모지
 * 배경 대비로 항목 경계를 또렷하게 준다.
 */
export function RoutineRow({
  routine,
  completed,
  weekCount,
  weekGoal,
  streak,
  color,
  isFirst,
  onToggle,
  onEdit,
}: RoutineRowProps) {
  const { colors } = useTheme();
  const goalReached = weekCount >= weekGoal;

  return (
    <Pressable
      onPress={onToggle}
      onLongPress={onEdit}
      delayLongPress={320}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: completed }}
      accessibilityLabel={`${routine.title}, 이번 주 ${weekCount} / ${weekGoal}회`}
      accessibilityHint="두 번 탭하면 완료를 켜거나 끕니다. 길게 누르면 수정합니다."
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? colors.tintSoft : 'transparent' },
      ]}
    >
      {!isFirst ? (
        <View style={[styles.separator, { backgroundColor: colors.separator }]} />
      ) : null}

      <View style={styles.rowInner}>
        <View style={[styles.accent, { backgroundColor: color }]} />

        <View
          style={[
            styles.emojiBubble,
            {
              backgroundColor: withAlpha(color, 0.16),
              borderColor: withAlpha(color, 0.34),
            },
          ]}
        >
          <Text style={styles.emoji}>{routine.emoji}</Text>
        </View>

        <View style={styles.textColumn}>
          <Text
            numberOfLines={1}
            style={[
              styles.title,
              {
                color: completed ? colors.secondaryLabel : colors.label,
                textDecorationLine: completed ? 'line-through' : 'none',
              },
            ]}
          >
            {routine.title}
          </Text>
          <Text numberOfLines={1} style={[styles.subtitle, { color: colors.secondaryLabel }]}>
            <Text style={{ color: goalReached ? color : colors.secondaryLabel, fontWeight: '700' }}>
              {weekCount} / {weekGoal}회
            </Text>
            {goalReached ? ' · 목표 달성' : ''}
            {streak >= 2 ? ` · 🔥 ${streak}일` : ''}
          </Text>
        </View>

        <CheckCircle completed={completed} color={color} size={24} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 50,
  },
  rowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 11,
    paddingRight: 13,
    paddingVertical: 7,
    gap: 10,
    minHeight: 50,
  },
  separator: {
    position: 'absolute',
    top: 0,
    right: 12,
    height: 1,
    left: 60,
  },
  accent: {
    width: 3,
    height: 26,
    borderRadius: 2,
    opacity: 0.9,
  },
  emojiBubble: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 18,
  },
  textColumn: {
    flex: 1,
    gap: 1,
  },
  title: {
    fontSize: 15.5,
    fontWeight: '600',
    letterSpacing: -0.25,
  },
  subtitle: {
    fontSize: 11.5,
    fontWeight: '500',
  },
});

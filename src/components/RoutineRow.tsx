import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Routine } from '../models/types';
import type { ThemeColors } from '../theme';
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
  colors: ThemeColors;
  isFirst: boolean;
  onToggle: () => void;
  onEdit: () => void;
}

/**
 * 오늘 화면의 루틴 한 줄.
 * - 행 아무 곳이나 누르면 완료/해제 (터치 영역 최소 56pt)
 * - 길게 누르면 수정·삭제 시트가 열린다
 */
export function RoutineRow({
  routine,
  completed,
  weekCount,
  weekGoal,
  streak,
  colors,
  isFirst,
  onToggle,
  onEdit,
}: RoutineRowProps) {
  const goalReached = weekCount >= weekGoal;
  const subtitle = goalReached
    ? `이번 주 ${weekCount} / ${weekGoal}회 · 목표 달성 🎉`
    : `이번 주 ${weekCount} / ${weekGoal}회`;

  return (
    <Pressable
      onPress={onToggle}
      onLongPress={onEdit}
      delayLongPress={350}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: completed }}
      accessibilityLabel={`${routine.title}, ${subtitle}`}
      accessibilityHint="두 번 탭하면 완료를 켜거나 끕니다. 길게 누르면 수정합니다."
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? colors.fill : 'transparent' },
      ]}
    >
      {!isFirst ? (
        <View
          style={[
            styles.separator,
            { backgroundColor: colors.separator },
          ]}
        />
      ) : null}
      <View style={styles.rowInner}>
        <View style={[styles.emojiBubble, { backgroundColor: colors.fill }]}>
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
            {subtitle}
            {streak >= 2 ? ` · 🔥 ${streak}일 연속` : ''}
          </Text>
        </View>

        <View style={styles.checkArea}>
          <CheckCircle completed={completed} colors={colors} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
  },
  rowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
    minHeight: 64,
  },
  separator: {
    position: 'absolute',
    top: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    left: 70,
  },
  emojiBubble: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 22,
  },
  textColumn: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  checkArea: {
    // 손가락으로 정확히 누르기 쉽도록 44pt 이상 확보
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

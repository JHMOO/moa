import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Routine } from '../models/types';
import { useTheme } from '../theme';
import { CheckCircle } from './CheckCircle';

interface RoutineRowProps {
  routine: Routine;
  completed: boolean;
  /** 루틴 포인트 컬러 (이모지 → 색) */
  color: string;
  isFirst: boolean;
  onToggle: () => void;
  onEdit: () => void;
  /** 순서 편집 모드 — 체크 대신 위/아래 이동 버튼을 보여 준다 */
  editing?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}

/**
 * 루틴 한 줄 — 이모지 + 이름 한 줄, 오른쪽에 동그란 체크.
 * 카드·배경 없이 1px 헤어라인만으로 나눈다. 높이 56pt로 한 화면에 넉넉히 들어간다.
 * - 행 아무 곳이나 누르면 완료/해제
 * - 길게 누르면 수정·삭제 시트
 * - 순서 편집 모드에서는 오른쪽의 ↑ / ↓ 버튼으로만 움직인다 (실수로 체크되지 않게).
 */
export function RoutineRow({
  routine,
  completed,
  color,
  isFirst,
  onToggle,
  onEdit,
  editing = false,
  canMoveUp = false,
  canMoveDown = false,
  onMoveUp,
  onMoveDown,
}: RoutineRowProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={editing ? undefined : onToggle}
      onLongPress={editing ? undefined : onEdit}
      delayLongPress={320}
      disabled={editing}
      accessibilityRole={editing ? 'text' : 'checkbox'}
      accessibilityState={editing ? undefined : { checked: completed }}
      accessibilityLabel={routine.title}
      accessibilityHint={
        editing ? '오른쪽 버튼으로 순서를 바꿉니다.' : '두 번 탭하면 완료를 켜거나 끕니다. 길게 누르면 수정합니다.'
      }
      style={({ pressed }) => [styles.row, { opacity: pressed && !editing ? 0.5 : 1 }]}
    >
      {!isFirst ? (
        <View style={[styles.separator, { backgroundColor: colors.separator }]} />
      ) : null}

      <Text style={styles.emoji}>{routine.emoji}</Text>
      <Text
        numberOfLines={1}
        style={[
          styles.title,
          { color: completed && !editing ? colors.tertiaryLabel : colors.label },
        ]}
      >
        {routine.title}
      </Text>

      {editing ? (
        <View style={styles.moveButtons}>
          <Pressable
            onPress={onMoveUp}
            disabled={!canMoveUp}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`${routine.title} 위로 이동`}
            accessibilityState={{ disabled: !canMoveUp }}
            style={({ pressed }) => [
              styles.moveButton,
              {
                backgroundColor: colors.fill,
                opacity: !canMoveUp ? 0.28 : pressed ? 0.55 : 1,
              },
            ]}
          >
            <Text style={[styles.moveGlyph, { color: colors.label }]}>↑</Text>
          </Pressable>
          <Pressable
            onPress={onMoveDown}
            disabled={!canMoveDown}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`${routine.title} 아래로 이동`}
            accessibilityState={{ disabled: !canMoveDown }}
            style={({ pressed }) => [
              styles.moveButton,
              {
                backgroundColor: colors.fill,
                opacity: !canMoveDown ? 0.28 : pressed ? 0.55 : 1,
              },
            ]}
          >
            <Text style={[styles.moveGlyph, { color: colors.label }]}>↓</Text>
          </Pressable>
        </View>
      ) : (
        <CheckCircle completed={completed} color={color} size={26} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 56,
    gap: 12,
  },
  separator: {
    position: 'absolute',
    top: 0,
    left: 34,
    right: 0,
    height: StyleSheet.hairlineWidth,
  },
  emoji: {
    width: 22,
    fontSize: 17,
    textAlign: 'center',
  },
  title: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
    letterSpacing: -0.3,
  },
  moveButtons: {
    flexDirection: 'row',
    gap: 6,
  },
  moveButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moveGlyph: {
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 20,
  },
});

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
  /** 순서 편집 모드 — 체크 대신 드래그 핸들(≡)을 보여 준다 */
  editing?: boolean;
  /** 순서 편집에서 지금 손가락으로 끌고 있는 줄인지 (살짝 떠 보이게) */
  dragging?: boolean;
  /** 드래그 핸들에 붙는 팬 제스처 (편집 모드에서만) */
  dragHandlers?: Record<string, unknown>;
}

/**
 * 루틴 한 줄 — 이모지 + 이름 한 줄, 오른쪽에 동그란 체크.
 * 카드·배경 없이 1px 헤어라인만으로 나눈다. 높이 56pt로 한 화면에 넉넉히 들어간다.
 * - 행 아무 곳이나 누르면 완료/해제
 * - 길게 누르면 수정·삭제 시트
 * - 순서 편집 모드에서는 오른쪽 ≡ 핸들을 잡아 위아래로 끌어 순서를 바꾼다 (실수로 체크되지 않게).
 */
export function RoutineRow({
  routine,
  completed,
  color,
  isFirst,
  onToggle,
  onEdit,
  editing = false,
  dragging = false,
  dragHandlers,
}: RoutineRowProps) {
  const { colors } = useTheme();

  const content = (
    <>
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
        <View
          {...dragHandlers}
          accessibilityRole="adjustable"
          accessibilityLabel={`${routine.title} 순서 바꾸기`}
          accessibilityHint="잡고 위아래로 끌어 순서를 바꿉니다."
          style={[
            styles.handle,
            {
              backgroundColor: dragging ? colors.label : colors.fill,
              opacity: dragging ? 1 : 0.9,
            },
          ]}
        >
          <Text
            style={[styles.handleGlyph, { color: dragging ? colors.background : colors.tertiaryLabel }]}
          >
            ≡
          </Text>
        </View>
      ) : (
        <CheckCircle completed={completed} color={color} size={26} />
      )}
    </>
  );

  // 편집 중에는 누름 동작이 없어야 핸들 드래그가 매끄럽다 — Pressable 대신 View 로 그린다.
  if (editing) {
    return (
      <View
        style={[
          styles.row,
          dragging && {
            backgroundColor: colors.surface,
            borderRadius: 14,
            shadowColor: '#000000',
            shadowOpacity: 0.18,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 6 },
            elevation: 8,
            transform: [{ scale: 1.015 }],
          },
        ]}
      >
        {content}
      </View>
    );
  }

  return (
    <Pressable
      onPress={onToggle}
      onLongPress={onEdit}
      delayLongPress={320}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: completed }}
      accessibilityLabel={routine.title}
      accessibilityHint="두 번 탭하면 완료를 켜거나 끕니다. 길게 누르면 수정합니다."
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.5 : 1 }]}
    >
      {content}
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
  handle: {
    width: 44,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleGlyph: {
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 20,
  },
});

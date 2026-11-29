import { Pressable, StyleSheet, Text, View } from 'react-native';

import { withAlpha } from '../constants/emojiPalette';
import type { Routine } from '../models/types';
import { useTheme } from '../theme';
import { CheckCircle } from './CheckCircle';

/** 카드 한 장의 높이 — 그리드 배치 계산(SortableRoutineGrid)과 같아야 한다 */
export const CARD_HEIGHT = 108;
/** 카드 사이 간격 */
export const CARD_GAP = 10;
/** 한 줄에 놓는 카드 수 */
export const CARD_COLUMNS = 3;

/** 그리드 폭 → 카드 한 장의 폭 */
export function cardWidthFor(gridWidth: number): number {
  return Math.floor((gridWidth - CARD_GAP * (CARD_COLUMNS - 1)) / CARD_COLUMNS);
}

/** 칸 번호 → 카드 왼쪽 위 좌표 */
export function cardPosition(index: number, cardWidth: number): { x: number; y: number } {
  const column = index % CARD_COLUMNS;
  const row = Math.floor(index / CARD_COLUMNS);
  return { x: column * (cardWidth + CARD_GAP), y: row * (CARD_HEIGHT + CARD_GAP) };
}

/** 카드 개수 → 그리드 전체 높이 */
export function gridHeightFor(count: number): number {
  const rows = Math.ceil(count / CARD_COLUMNS);
  return rows === 0 ? 1 : rows * CARD_HEIGHT + (rows - 1) * CARD_GAP;
}

interface RoutineCardProps {
  routine: Routine;
  completed: boolean;
  color: string;
  width: number;
  onToggle: () => void;
  onEdit: () => void;
  subtitle?: string | null;
  streak?: string | null;
  /** 편집 모드 — 체크 대신 왼쪽 위 선택 원, 오른쪽 위 ≡ 핸들 */
  editing?: boolean;
  dragging?: boolean;
  dragHandlers?: Record<string, unknown>;
  selected?: boolean;
  onSelect?: () => void;
}

/**
 * 루틴 카드 — 3×n 그리드의 한 칸.
 * 위: 이모지 + 체크 원, 아래: 이름 두 줄 + 연속 기록/기록 한 줄.
 * 완료하면 카드 바탕이 루틴 색으로 옅게 물든다.
 * - 누르면 완료/해제, 길게 누르면 메모·수치 기록 시트 (리스트 방식과 같다)
 * - 편집 모드에서는 카드를 누르면 삭제 선택, ≡ 핸들을 끌면 자리 이동
 */
export function RoutineCard({
  routine,
  completed,
  color,
  width,
  onToggle,
  onEdit,
  subtitle,
  streak,
  editing = false,
  dragging = false,
  dragHandlers,
  selected = false,
  onSelect,
}: RoutineCardProps) {
  const { colors, isDark } = useTheme();
  const tinted = completed && !editing;
  const background = tinted ? withAlpha(color, isDark ? 0.24 : 0.14) : colors.fill;
  const meta = streak ?? subtitle ?? null;

  const body = (
    <>
      <View style={styles.top}>
        {editing ? (
          <View
            style={[
              styles.selectCircle,
              selected
                ? { backgroundColor: colors.danger, borderColor: 'transparent' }
                : { borderColor: colors.hairline },
            ]}
          >
            {selected ? <Text style={styles.selectCheck}>✓</Text> : null}
          </View>
        ) : (
          <Text style={styles.emoji}>{routine.emoji}</Text>
        )}
        {editing ? (
          <View
            {...dragHandlers}
            accessibilityRole="adjustable"
            accessibilityLabel={`${routine.title} 자리 바꾸기`}
            accessibilityHint="잡고 끌어 자리를 바꿉니다."
            hitSlop={8}
            style={[
              styles.handle,
              { backgroundColor: dragging ? colors.label : colors.background },
            ]}
          >
            <Text
              style={[
                styles.handleGlyph,
                { color: dragging ? colors.background : colors.tertiaryLabel },
              ]}
            >
              ≡
            </Text>
          </View>
        ) : (
          <CheckCircle completed={completed} color={color} size={22} />
        )}
      </View>

      <View style={styles.bottom}>
        {editing ? <Text style={styles.emojiSmall}>{routine.emoji}</Text> : null}
        <Text
          numberOfLines={2}
          style={[styles.title, { color: tinted ? colors.secondaryLabel : colors.label }]}
        >
          {routine.title}
        </Text>
        {!editing && meta ? (
          <Text numberOfLines={1} style={[styles.meta, { color: colors.tertiaryLabel }]}>
            {meta}
          </Text>
        ) : null}
      </View>
    </>
  );

  const frame = [
    styles.card,
    { width, backgroundColor: background },
    dragging && {
      backgroundColor: colors.surface,
      shadowColor: '#000000',
      shadowOpacity: 0.2,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 8 },
      elevation: 8,
      transform: [{ scale: 1.05 }],
    },
  ];

  if (editing) {
    return (
      <Pressable
        onPress={onSelect}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: selected }}
        accessibilityLabel={`${routine.title} 선택`}
        style={frame}
      >
        {body}
      </Pressable>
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
      accessibilityHint="두 번 탭하면 완료를 켜거나 끕니다. 길게 누르면 메모·수치를 남기거나 수정합니다."
      style={({ pressed }) => [...frame, { opacity: pressed ? 0.6 : 1 }]}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    height: CARD_HEIGHT,
    borderRadius: 18,
    padding: 12,
    justifyContent: 'space-between',
  },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  emoji: {
    fontSize: 24,
    lineHeight: 28,
  },
  emojiSmall: {
    fontSize: 14,
    lineHeight: 18,
  },
  bottom: {
    gap: 2,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.3,
    lineHeight: 18,
  },
  meta: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  selectCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectCheck: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 14,
  },
  handle: {
    width: 34,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleGlyph: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 18,
  },
});

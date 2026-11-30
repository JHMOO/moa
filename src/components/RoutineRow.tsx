import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { emojiFont } from '../constants/emojiFont';

import type { Routine } from '../models/types';
import { useTheme } from '../theme';
import { CheckCircle } from './CheckCircle';
import { FailMark } from './FailMark';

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
  /** 편집 모드에서 삭제할 루틴으로 골랐는지 (이모지 앞 원형 체크박스) */
  selected?: boolean;
  /** 편집 모드에서 체크박스(또는 이름)를 눌렀을 때 */
  onSelect?: () => void;
  /** 이름 아래 작은 줄 — 그날 남긴 수치·메모 */
  subtitle?: string | null;
  /** 체크 왼쪽의 연속 기록 (예: `🔥 12일`) */
  streak?: string | null;
  /** 하루 목표 실패 — 체크 대신 빨간 ✕ */
  failed?: boolean;
  /** 쉬는 날 (아직 안 함) — 흐리게 */
  resting?: boolean;
}

/**
 * 루틴 한 줄 — 이모지 + 이름 한 줄, 오른쪽에 동그란 체크.
 * 카드·배경 없이 1px 헤어라인만으로 나눈다. 높이 56pt로 한 화면에 넉넉히 들어간다.
 * - 행 아무 곳이나 누르면 완료/해제
 * - 길게 누르면 수정·삭제 시트
 * - 순서 편집 모드에서는 오른쪽 ≡ 핸들을 잡아 위아래로 끌어 순서를 바꾼다 (실수로 체크되지 않게).
 */
export const RoutineRow = memo(function RoutineRow({
  routine,
  completed,
  color,
  isFirst,
  onToggle,
  onEdit,
  editing = false,
  dragging = false,
  dragHandlers,
  selected = false,
  onSelect,
  subtitle,
  failed = false,
  streak,
  resting = false,
}: RoutineRowProps) {
  const { colors } = useTheme();

  const content = (
    <>
      {!isFirst ? (
        <View
          style={[
            styles.separator,
            editing && styles.separatorEditing,
            { backgroundColor: colors.separator },
          ]}
        />
      ) : null}

      {editing ? (
        <Pressable
          onPress={onSelect}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: selected }}
          accessibilityLabel={`${routine.title} 선택`}
          hitSlop={6}
          style={styles.selectArea}
        >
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
          <Text style={[styles.emoji, emojiFont()]}>{routine.emoji}</Text>
          <Text numberOfLines={1} style={[styles.title, { color: colors.label }]}>
            {routine.title}
          </Text>
        </Pressable>
      ) : (
        <>
          <Text style={[styles.emoji, emojiFont()]}>{routine.emoji}</Text>
          <View style={styles.titleColumn}>
            <Text
              numberOfLines={1}
              style={[styles.titleText, { color: completed ? colors.tertiaryLabel : colors.label }]}
            >
              {routine.title}
            </Text>
            {subtitle ? (
              <Text
                numberOfLines={1}
                style={[styles.subtitle, { color: failed ? colors.danger : colors.tertiaryLabel }]}
              >
                {subtitle}
              </Text>
            ) : null}
          </View>
          {streak ? (
            <Text numberOfLines={1} style={[styles.streak, { color: colors.secondaryLabel }]}>
              {streak}
            </Text>
          ) : null}
        </>
      )}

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
            style={[
              styles.handleGlyph,
              { color: dragging ? colors.background : colors.tertiaryLabel },
            ]}
          >
            ≡
          </Text>
        </View>
      ) : failed ? (
        <FailMark size={26} />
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
      accessibilityHint="두 번 탭하면 완료를 켜거나 끕니다. 길게 누르면 메모·수치를 남기거나 수정합니다."
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.5 : resting ? 0.45 : 1 }]}
    >
      {content}
    </Pressable>
  );
});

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
  separatorEditing: {
    left: 70,
  },
  selectArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    alignSelf: 'stretch',
  },
  selectCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectCheck: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 15,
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
  titleColumn: {
    flex: 1,
    justifyContent: 'center',
  },
  titleText: {
    fontSize: 16,
    fontWeight: '500',
    letterSpacing: -0.3,
  },
  subtitle: {
    marginTop: 2,
    fontSize: 12,
    letterSpacing: -0.1,
  },
  streak: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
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

import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { emojiFont } from '../constants/emojiFont';

import { withAlpha } from '../constants/emojiPalette';
import type { Routine } from '../models/types';
import { useTheme } from '../theme';
import { CheckCircle } from './CheckCircle';
import { FailMark } from './FailMark';

/** 카드 한 장의 높이 — 그리드 배치 계산(SortableRoutineGrid)과 같아야 한다 */
export const CARD_HEIGHT = 120;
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
  /** 맨 아래 목표 줄 (예: `매일`, `주 3회`, `쉬는 날`) — 횟수 루틴은 progress 가 대신한다 */
  goal?: string | null;
  /** 하루 목표 횟수 루틴의 진행 — 맨 아래 칸 막대 + `3/8 이상` */
  progress?: { count: number; target: number; mode: 'atLeast' | 'atMost' } | null;
  streak?: string | null;
  /** 편집 모드 — 체크 대신 왼쪽 위 선택 원 */
  editing?: boolean;
  dragging?: boolean;
  selected?: boolean;
  /** 하루 목표 실패 — 빨간 테두리·✕ 표시 */
  failed?: boolean;
  /** 쉬는 날 (아직 안 함) — 흐리게 */
  resting?: boolean;
}

/**
 * 루틴 카드 — 3×n 그리드의 한 칸.
 * 위: 이모지 + 체크 원, 아래: 연속 기록 → 이름 → 목표 줄(횟수 루틴은 칸 막대).
 * 모든 카드가 같은 자리에 같은 정보를 둔다 (2026-12-10 사용자 결정, E안).
 * 완료하면 카드 바탕이 루틴 색으로 옅게 물든다.
 * - 누르면 완료/해제, 길게 누르면 메모·수치 기록 시트 (리스트 방식과 같다)
 * - 편집 모드에서는 카드를 톡 누르면 삭제 선택, 누른 채 끌면 자리 이동
 *
 * `memo` 로 감싸 다른 카드의 체크에 다시 그리지 않는다 (콜백은 부르는 쪽에서 고정해 넘긴다).
 */
export const RoutineCard = memo(function RoutineCard({
  routine,
  completed,
  color,
  width,
  onToggle,
  onEdit,
  goal,
  progress,
  streak,
  editing = false,
  dragging = false,
  selected = false,
  failed = false,
  resting = false,
}: RoutineCardProps) {
  const { colors, isDark, neu } = useTheme();
  const showFail = failed && !editing;
  const tinted = completed && !editing && !showFail;
  const background = showFail
    ? withAlpha(colors.danger, isDark ? 0.2 : 0.1)
    : tinted
      ? withAlpha(color, isDark ? 0.24 : 0.14)
      : neu
        ? colors.background
        : colors.surface;
  const over = !!progress && progress.mode === 'atMost' && progress.count > progress.target;
  const track = withAlpha(colors.label, isDark ? 0.14 : 0.08);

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
          <Text style={[styles.emoji, emojiFont()]}>{routine.emoji}</Text>
        )}
        {editing ? null : showFail ? (
          <FailMark size={22} />
        ) : (
          <CheckCircle completed={completed} color={color} size={22} />
        )}
      </View>

      <View style={styles.bottom}>
        {editing ? <Text style={[styles.emojiSmall, emojiFont()]}>{routine.emoji}</Text> : null}
        {/* 연속 기록은 이름 위, 목표·진행은 이름 아래 — 루틴 종류와 상관없이 같은 자리 */}
        {!editing && streak ? (
          <Text numberOfLines={1} style={[styles.meta, { color: colors.tertiaryLabel }]}>
            {streak}
          </Text>
        ) : null}
        <Text
          numberOfLines={editing ? 2 : 1}
          adjustsFontSizeToFit
          minimumFontScale={0.78}
          style={[styles.title, { color: tinted ? colors.secondaryLabel : colors.label }]}
        >
          {routine.title}
        </Text>
        {editing ? null : progress ? (
          <View style={styles.foot}>
            <View style={styles.bar}>
              {segmentsFor(progress).map((filled, index) => (
                <View
                  key={index}
                  style={[
                    styles.segment,
                    {
                      backgroundColor:
                        filled === 'over' || (filled && over)
                          ? colors.danger
                          : filled
                            ? color
                            : track,
                    },
                  ]}
                />
              ))}
            </View>
            <Text
              numberOfLines={1}
              style={[styles.footText, { color: over ? colors.danger : colors.tertiaryLabel }]}
            >
              {`${progress.count}/${progress.target} ${progress.mode === 'atMost' ? '이하' : '이상'}`}
            </Text>
          </View>
        ) : goal ? (
          <Text numberOfLines={1} style={[styles.footText, { color: colors.tertiaryLabel }]}>
            {goal}
          </Text>
        ) : null}
      </View>
    </>
  );

  const frame = [
    styles.card,
    { width, backgroundColor: background },
    showFail && { borderWidth: 1.5, borderColor: withAlpha(colors.danger, 0.55) },
    // 뉴모피즘: 할 일 카드만 살짝 떠 있다. 끝낸 카드는 평면(색만 물듦) — 사용자 요청
    neu && !dragging && !tinted ? neu.raised : null,
    resting && !editing && { opacity: 0.5 },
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

  // 편집 중 터치(톡 = 선택, 누르고 끌기 = 자리 이동)는 감싸는 SortableRoutineGrid 가 받는다.
  if (editing) {
    return (
      <View
        accessibilityRole="checkbox"
        accessibilityState={{ checked: selected }}
        accessibilityLabel={`${routine.title} 선택`}
        accessibilityHint="누르고 끌면 자리를 바꿉니다."
        style={frame}
      >
        {body}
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
      // 쉬는 날 흐림이 누름 스타일에 덮이지 않게 여기서 함께 정한다
      style={({ pressed }) => [...frame, { opacity: pressed ? 0.6 : resting ? 0.5 : 1 }]}
    >
      {body}
    </Pressable>
  );
});

/** 칸 막대 — 목표가 10회를 넘으면 한 줄 막대(칸 1개 비율 대신 10칸으로 나눠 채움) */
const MAX_SEGMENTS = 10;
function segmentsFor(progress: {
  count: number;
  target: number;
  mode: 'atLeast' | 'atMost';
}): (boolean | 'over')[] {
  const { count, target, mode } = progress;
  const total = mode === 'atMost' ? Math.max(target, count) : target;
  if (total <= MAX_SEGMENTS) {
    return Array.from({ length: total }, (_, i) =>
      i < count ? (mode === 'atMost' && i >= target ? 'over' : true) : false,
    );
  }
  const filled = Math.round((Math.min(count, total) / total) * MAX_SEGMENTS);
  return Array.from({ length: MAX_SEGMENTS }, (_, i) => i < filled);
}

const styles = StyleSheet.create({
  card: {
    height: CARD_HEIGHT,
    borderRadius: 20,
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
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bar: {
    flex: 1,
    flexDirection: 'row',
    gap: 2,
  },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  footText: {
    fontSize: 10.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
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
});

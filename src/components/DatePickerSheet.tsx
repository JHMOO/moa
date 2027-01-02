import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { SoftBackdrop } from './SoftBackdrop';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SCREEN_PADDING, useTheme } from '../theme';
import {
  WEEKDAY_LABELS,
  addMonths,
  formatYearMonth,
  fromDateKey,
  startOfMonth,
  toDateKey,
  weekdayIndex,
} from '../utils/date';

interface DatePickerSheetProps {
  visible: boolean;
  /** 지금 보고 있는 날짜 (`YYYY-MM-DD`) */
  selectedDateKey: string;
  /** 오늘 (`YYYY-MM-DD`) — 이 날짜까지만 고를 수 있다 */
  todayDateKey: string;
  onSelect: (dateKey: string) => void;
  onClose: () => void;
}

/** 달력 한 칸의 높이 */
const CELL_HEIGHT = 42;

/**
 * 날짜 선택 달력 — 네이티브 모듈 없이 RN 만으로 만든 월 달력 모달.
 *
 * - 왼쪽/오른쪽 화살표로 달을 넘기고, 날짜를 누르면 그 날로 이동한다.
 * - **오늘 이후(미래) 날짜는 고를 수 없다** (흐리게 보이고 눌리지 않는다).
 * - 보고 있던 날짜는 채워진 원, 오늘은 테두리로 표시한다.
 * - 아래 시트로 올라오고, 바깥을 누르거나 '닫기'를 누르면 닫힌다.
 */
export function DatePickerSheet({
  visible,
  selectedDateKey,
  todayDateKey,
  onSelect,
  onClose,
}: DatePickerSheetProps) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const [month, setMonth] = useState(() => startOfMonth(fromDateKey(selectedDateKey)));

  // 열릴 때마다 보고 있던 날짜의 달로 맞춘다.
  useEffect(() => {
    if (!visible) return;
    setMonth(startOfMonth(fromDateKey(selectedDateKey)));
  }, [visible, selectedDateKey]);

  const today = useMemo(() => fromDateKey(todayDateKey), [todayDateKey]);
  const thisMonth = useMemo(() => startOfMonth(today), [today]);

  const cells: Array<{ dateKey: string; day: number; isFuture: boolean } | null> = useMemo(() => {
    const first = startOfMonth(month);
    const leading = weekdayIndex(first);
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const result: Array<{ dateKey: string; day: number; isFuture: boolean } | null> = [];
    for (let index = 0; index < leading; index += 1) result.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      const date = new Date(month.getFullYear(), month.getMonth(), day);
      const dateKey = toDateKey(date);
      result.push({ dateKey, day, isFuture: dateKey > todayDateKey });
    }
    // 6줄(42칸)로 높이를 고정해, 달이 바뀌어도 시트 높이가 흔들리지 않게 한다.
    while (result.length % 7 !== 0) result.push(null);
    while (result.length < 42) result.push(null);
    return result;
  }, [month, todayDateKey]);

  const rows = useMemo(() => {
    const chunks: Array<typeof cells> = [];
    for (let index = 0; index < cells.length; index += 7) {
      chunks.push(cells.slice(index, index + 7));
    }
    return chunks;
  }, [cells]);

  const canGoNext = month.getTime() < thisMonth.getTime();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.root}>
        <SoftBackdrop isDark={isDark} />
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="날짜 선택 닫기"
        />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.separator,
              marginBottom: Math.max(insets.bottom, 10) + 8,
            },
          ]}
        >
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.label }]}>날짜 선택</Text>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="닫기"
            >
              <Text style={[styles.close, { color: colors.secondaryLabel }]}>닫기</Text>
            </Pressable>
          </View>

          <View style={styles.monthRow}>
            <Pressable
              onPress={() => setMonth((current) => addMonths(current, -1))}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="이전 달"
              style={({ pressed }) => [styles.arrow, { opacity: pressed ? 0.4 : 1 }]}
            >
              <Text style={[styles.arrowText, { color: colors.label }]}>‹</Text>
            </Pressable>

            <Text style={[styles.monthLabel, { color: colors.label }]}>
              {formatYearMonth(month)}
            </Text>

            <Pressable
              onPress={() => {
                if (canGoNext) setMonth((current) => addMonths(current, 1));
              }}
              disabled={!canGoNext}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="다음 달"
              accessibilityState={{ disabled: !canGoNext }}
              style={({ pressed }) => [
                styles.arrow,
                { opacity: !canGoNext ? 0.18 : pressed ? 0.4 : 1 },
              ]}
            >
              <Text style={[styles.arrowText, { color: colors.label }]}>›</Text>
            </Pressable>
          </View>

          <View style={styles.weekRow}>
            {WEEKDAY_LABELS.map((label) => (
              <Text key={label} style={[styles.weekday, { color: colors.tertiaryLabel }]}>
                {label}
              </Text>
            ))}
          </View>

          {rows.map((week, weekIndex) => (
            <View key={`week-${weekIndex}`} style={styles.week}>
              {week.map((cell, dayIndex) => {
                if (!cell) {
                  return <View key={`blank-${weekIndex}-${dayIndex}`} style={styles.cell} />;
                }
                const isSelected = cell.dateKey === selectedDateKey;
                const isToday = cell.dateKey === todayDateKey;
                return (
                  <Pressable
                    key={cell.dateKey}
                    disabled={cell.isFuture}
                    onPress={() => onSelect(cell.dateKey)}
                    accessibilityRole="button"
                    accessibilityLabel={`${month.getFullYear()}년 ${month.getMonth() + 1}월 ${cell.day}일`}
                    accessibilityState={{ selected: isSelected, disabled: cell.isFuture }}
                    style={({ pressed }) => [styles.cell, { opacity: pressed ? 0.55 : 1 }]}
                  >
                    <View
                      style={[
                        styles.dayWrap,
                        isSelected && { backgroundColor: colors.label },
                        !isSelected && isToday && { borderColor: colors.tint, borderWidth: 1 },
                      ]}
                    >
                      <Text
                        style={[
                          styles.day,
                          {
                            color: cell.isFuture
                              ? colors.tertiaryLabel
                              : isSelected
                                ? colors.background
                                : colors.label,
                            fontWeight: isSelected || isToday ? '800' : '500',
                          },
                        ]}
                      >
                        {cell.day}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}

          <Pressable
            onPress={() => onSelect(todayDateKey)}
            accessibilityRole="button"
            accessibilityLabel="오늘로 이동"
            style={({ pressed }) => [
              styles.todayButton,
              { backgroundColor: colors.fill, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Text style={[styles.todayText, { color: colors.label }]}>
              오늘 ({today.getMonth() + 1}.{today.getDate()})로 이동
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

/** 달력이 놓이는 카드 폭에서 한 칸을 7등분하기 위한 기준 — 스타일시트에서 flex 로 나눈다 */
const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  sheet: {
    marginHorizontal: SCREEN_PADDING,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth * 2,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    paddingBottom: 8,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  close: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    paddingBottom: 6,
  },
  arrow: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowText: {
    fontSize: 24,
    fontWeight: '600',
    lineHeight: 28,
  },
  monthLabel: {
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
  weekRow: {
    flexDirection: 'row',
    paddingBottom: 2,
  },
  weekday: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
  },
  week: {
    flexDirection: 'row',
  },
  cell: {
    flex: 1,
    height: CELL_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  day: {
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  todayButton: {
    marginTop: 10,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
});

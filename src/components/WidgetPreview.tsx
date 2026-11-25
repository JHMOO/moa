import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { withAlpha } from '../constants/emojiPalette';
import type {
  WidgetMonthCell,
  WidgetRoutineItem,
  WidgetStatsItem,
  WidgetStatsPayload,
  WidgetTodayPayload,
  WidgetYearWeek,
} from '../storage/widgetSnapshot';
import { WIDGET_SIZE_ASPECT, type WidgetSize } from '../storage/widgetSettings';
import { SCREEN_PADDING, useTheme } from '../theme';
import { CheckCircle } from './CheckCircle';

/**
 * 실제 iOS 홈 화면 위젯과 같은 **규격·비율·질감**으로 그린 미리보기.
 *
 * - 소 (small)  : 1:1 정사각형 — 화면 폭의 약 46% (실제 155pt / 329pt 비율)
 * - 중 (medium) : 2:1 가로형 — 화면 폭 전체
 * - 대 (large)  : 2:2 큰 정사각형 — 화면 폭 전체, 높이 = 폭
 *
 * 위젯은 앱 유리보다 살짝 더 불투명하고, 모서리가 더 크게 둥글다.
 */

interface Metrics {
  padding: number;
  radius: number;
  gap: number;
  title: number;
  subtitle: number;
  badge: number;
  badgeHeight: number;
  headerGap: number;
  rowHeight: number;
  rowGap: number;
  emojiBox: number;
  emoji: number;
  rowTitle: number;
  check: number;
  percent: number;
  count: number;
  barHeight: number;
  titleColumn: number;
}

const METRICS: Record<WidgetSize, Metrics> = {
  small: {
    padding: 10,
    radius: 20,
    gap: 5,
    title: 11.5,
    subtitle: 8.5,
    badge: 9.5,
    badgeHeight: 17,
    headerGap: 8,
    rowHeight: 25,
    rowGap: 3,
    emojiBox: 17,
    emoji: 11,
    rowTitle: 10.5,
    check: 15,
    percent: 19,
    count: 8.5,
    barHeight: 3.5,
    titleColumn: 60,
  },
  medium: {
    padding: 12,
    radius: 22,
    gap: 6,
    title: 14,
    subtitle: 9.5,
    badge: 10.5,
    badgeHeight: 19,
    headerGap: 12,
    rowHeight: 30,
    rowGap: 4,
    emojiBox: 22,
    emoji: 13,
    rowTitle: 12,
    check: 17,
    percent: 22,
    count: 10,
    barHeight: 4,
    titleColumn: 78,
  },
  large: {
    padding: 13,
    radius: 24,
    gap: 7,
    title: 15,
    subtitle: 10,
    badge: 11.5,
    badgeHeight: 21,
    headerGap: 14,
    rowHeight: 33,
    rowGap: 5,
    emojiBox: 25,
    emoji: 15,
    rowTitle: 13,
    check: 18,
    percent: 26,
    count: 11,
    barHeight: 4.5,
    titleColumn: 88,
  },
};

/** 미리보기 카드의 실제 픽셀 폭 (화면 폭 기준) */
function useWidgetBox(size: WidgetSize) {
  const { width } = useWindowDimensions();
  const container = width - SCREEN_PADDING * 2;
  const boxWidth = size === 'small' ? Math.round(container * 0.46) : container;
  return {
    boxWidth,
    aspect: WIDGET_SIZE_ASPECT[size],
    innerWidth: boxWidth - METRICS[size].padding * 2,
  };
}

function widgetShellStyle(
  boxWidth: number,
  aspect: number,
  metrics: Metrics,
  colors: ReturnType<typeof useTheme>['colors'],
): StyleProp<ViewStyle> {
  return {
    width: boxWidth,
    aspectRatio: aspect,
    borderRadius: metrics.radius,
    borderWidth: 1,
    padding: metrics.padding,
    gap: metrics.gap,
    backgroundColor: colors.widget,
    borderColor: colors.widgetBorder,
    shadowColor: colors.glassShadow,
    shadowOpacity: 0.55,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
    overflow: 'hidden',
  };
}

interface TodayWidgetPreviewProps {
  payload: WidgetTodayPayload;
  dateLabel: string;
  onToggle: (routineId: string) => void;
}

/** ① 오늘 루틴 체크 위젯 — 규격에 따라 개수와 배치만 자동으로 바뀐다 */
export function TodayWidgetPreview({ payload, dateLabel, onToggle }: TodayWidgetPreviewProps) {
  const { colors } = useTheme();
  const size = payload.size;
  const metrics = METRICS[size];
  const { boxWidth, aspect } = useWidgetBox(size);

  return (
    <View style={widgetShellStyle(boxWidth, aspect, metrics, colors)}>
      <View style={[styles.header, { gap: metrics.headerGap }]}>
        <View style={styles.headerText}>
          <Text
            numberOfLines={1}
            style={[styles.widgetTitle, { color: colors.label, fontSize: metrics.title }]}
          >
            오늘의 루틴
          </Text>
          <Text
            numberOfLines={1}
            style={[
              styles.widgetSubtitle,
              { color: colors.secondaryLabel, fontSize: metrics.subtitle },
            ]}
          >
            {dateLabel}
          </Text>
        </View>
        <View
          style={[
            styles.badge,
            {
              backgroundColor: colors.widgetFill,
              height: metrics.badgeHeight,
              paddingHorizontal: size === 'small' ? 6 : 8,
            },
          ]}
        >
          <Text style={[styles.badgeText, { color: colors.label, fontSize: metrics.badge }]}>
            {payload.completedToday}/{payload.totalCount}
          </Text>
        </View>
      </View>

      {payload.items.length === 0 ? (
        <Text
          style={[styles.emptyText, { color: colors.secondaryLabel, fontSize: metrics.rowTitle }]}
        >
          표시할 루틴이 없어요.
        </Text>
      ) : (
        <View style={[styles.list, { gap: metrics.rowGap, flex: 1 }]}>
          {payload.items.map((item) => (
            <TodayWidgetItem
              key={item.id}
              item={item}
              metrics={metrics}
              period={payload.size}
              onToggle={onToggle}
            />
          ))}
        </View>
      )}

      {payload.hiddenCount > 0 ? (
        <Text
          style={[styles.footer, { color: colors.secondaryLabel, fontSize: metrics.subtitle }]}
        >
          +{payload.hiddenCount}개 더 있어요
        </Text>
      ) : null}
    </View>
  );
}

function TodayWidgetItem({
  item,
  metrics,
  onToggle,
}: {
  item: WidgetRoutineItem;
  metrics: Metrics;
  /** 규격 — 행이 남는 높이를 채우도록 늘어난다 */
  period: WidgetSize;
  onToggle: (routineId: string) => void;
}) {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={() => onToggle(item.id)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: item.isCompletedToday }}
      accessibilityLabel={`${item.title} 체크`}
      style={({ pressed }) => [
        styles.itemRow,
        {
          flex: 1,
          maxHeight: Math.round(metrics.rowHeight * 1.28),
          gap: Math.max(4, metrics.rowTitle * 0.5),
          paddingHorizontal: Math.max(5, metrics.padding * 0.55),
          borderRadius: Math.max(7, metrics.rowHeight * 0.36),
          backgroundColor: pressed ? withAlpha(item.color, 0.16) : colors.widgetFill,
          borderColor: withAlpha(item.color, 0.26),
        },
      ]}
    >
      <View
        style={[
          styles.itemEmoji,
          {
            width: metrics.emojiBox,
            height: metrics.emojiBox,
            borderRadius: Math.round(metrics.emojiBox * 0.32),
            backgroundColor: withAlpha(item.color, 0.18),
          },
        ]}
      >
        <Text style={{ fontSize: metrics.emoji }}>{item.emoji}</Text>
      </View>
      <Text
        numberOfLines={1}
        style={[
          styles.itemTitle,
          {
            color: item.isCompletedToday ? colors.secondaryLabel : colors.label,
            fontSize: metrics.rowTitle,
            textDecorationLine: item.isCompletedToday ? 'line-through' : 'none',
          },
        ]}
      >
        {item.title}
      </Text>
      <CheckCircle completed={item.isCompletedToday} color={item.color} size={metrics.check} />
    </Pressable>
  );
}

interface StatsWidgetPreviewProps {
  payload: WidgetStatsPayload;
}

/** ② 달성률 위젯 — 고른 규격(소/중/대)과 기간(주간/월간/연간)을 실제로 그린다 */
export function StatsWidgetPreview({ payload }: StatsWidgetPreviewProps) {
  const { colors } = useTheme();
  const size = payload.size;
  const metrics = METRICS[size];
  const { boxWidth, aspect } = useWidgetBox(size);
  const percent = Math.round(payload.ratio * 100);
  const [itemsBox, setItemsBox] = useState({ width: 0, height: 0 });

  const handleItemsLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setItemsBox({ width, height });
  };

  const count = payload.items.length;
  const rowHeight =
    count > 0 && itemsBox.height > 0
      ? (itemsBox.height - metrics.rowGap * (count - 1)) / count
      : metrics.rowHeight;
  const availableWidth = itemsBox.width > 0 ? itemsBox.width : boxWidth - metrics.padding * 2;

  return (
    <View style={widgetShellStyle(boxWidth, aspect, metrics, colors)}>
      <View style={[styles.header, { gap: metrics.headerGap }]}>
        <View style={styles.headerText}>
          <Text
            numberOfLines={1}
            style={[styles.widgetTitle, { color: colors.label, fontSize: metrics.title }]}
          >
            {payload.title}
          </Text>
          <Text
            numberOfLines={1}
            style={[
              styles.widgetSubtitle,
              { color: colors.secondaryLabel, fontSize: metrics.subtitle },
            ]}
          >
            {payload.rangeLabel}
          </Text>
        </View>
        <View style={styles.headerNumber}>
          <Text style={[styles.percentText, { color: colors.label, fontSize: metrics.percent }]}>
            {percent}%
          </Text>
          <Text
            numberOfLines={1}
            style={[
              styles.headerCount,
              { color: colors.secondaryLabel, fontSize: metrics.count },
            ]}
          >
            {payload.completedTotal}/{payload.denominatorTotal}
            {payload.unit}
          </Text>
        </View>
      </View>

      <View style={[styles.barTrack, { height: metrics.barHeight, backgroundColor: colors.track }]}>
        <View
          style={{
            width: `${percent}%`,
            height: '100%',
            borderRadius: 999,
            backgroundColor: colors.tint,
          }}
        />
      </View>

      {payload.items.length === 0 ? (
        <Text
          style={[styles.emptyText, { color: colors.secondaryLabel, fontSize: metrics.rowTitle }]}
        >
          표시할 루틴이 없어요.
        </Text>
      ) : (
        <View
          style={[styles.list, { gap: metrics.rowGap, flex: 1 }]}
          onLayout={handleItemsLayout}
        >
          {payload.items.map((item) => (
            <StatsWidgetItem
              key={item.id}
              item={item}
              metrics={metrics}
              size={size}
              period={payload.period}
              unit={payload.unit}
              rowHeight={rowHeight}
              availableWidth={availableWidth}
            />
          ))}
        </View>
      )}

      {payload.hiddenCount > 0 ? (
        <Text style={[styles.footer, { color: colors.secondaryLabel, fontSize: metrics.subtitle }]}>
          +{payload.hiddenCount}개 더 있어요
        </Text>
      ) : null}
    </View>
  );
}

function StatsWidgetItem({
  item,
  metrics,
  size,
  period,
  unit,
  rowHeight,
  availableWidth,
}: {
  item: WidgetStatsItem;
  metrics: Metrics;
  size: WidgetSize;
  period: WidgetStatsPayload['period'];
  unit: '회' | '일';
  rowHeight: number;
  availableWidth: number;
}) {
  const { colors } = useTheme();
  const showCount = size !== 'small';
  const gap = Math.max(3, metrics.rowTitle * 0.4);
  const paddingH = Math.max(4, metrics.padding * 0.4);
  const countWidth = 44;

  // 월간 칸은 줄 높이에 맞춰 줄인다 — 어떤 규격에서도 카드 밖으로 넘치지 않게.
  const monthCell = Math.max(
    2.5,
    Math.min(10, Math.floor(((rowHeight - 3) / 6 - 0.7) * 10) / 10),
  );
  const monthGap = Math.max(0.4, monthCell * 0.16);

  // 연간 잔디는 남는 가로 폭을 정확히 나눠 쓴다 (제목 폭은 고정).
  const yearWidth = Math.max(
    60,
    availableWidth -
      paddingH * 2 -
      metrics.emojiBox -
      metrics.titleColumn -
      gap * 3 -
      (showCount ? countWidth : 0),
  );

  // 주간 도트도 규격에 맞는 크기로 (작은 위젯에서 제목 자리를 뺏지 않게)
  const weekDot = Math.max(
    4,
    Math.min(
      size === 'small' ? 6.5 : size === 'medium' ? 8.5 : 10,
      (rowHeight - 12) * 0.5,
    ),
  );

  return (
    <View
      style={[
        styles.itemRow,
        {
          height: rowHeight,
          gap,
          paddingHorizontal: paddingH,
          borderRadius: Math.max(6, rowHeight * 0.3),
          backgroundColor: 'transparent',
          borderColor: 'transparent',
        },
      ]}
    >
      <View
        style={[
          styles.itemEmoji,
          {
            width: metrics.emojiBox,
            height: metrics.emojiBox,
            borderRadius: Math.round(metrics.emojiBox * 0.32),
            backgroundColor: withAlpha(item.color, 0.18),
          },
        ]}
      >
        <Text style={{ fontSize: metrics.emoji }}>{item.emoji}</Text>
      </View>

      <Text
        numberOfLines={1}
        style={[
          styles.itemTitle,
          {
            color: colors.label,
            fontSize: metrics.rowTitle,
            maxWidth: size === 'small' ? metrics.titleColumn : undefined,
            width: period === 'year' ? metrics.titleColumn : undefined,
          },
        ]}
      >
        {item.title}
      </Text>

      {period === 'week' && item.completedDays ? (
        <WeekDots item={item} dot={weekDot} />
      ) : null}
      {period === 'month' && item.monthCells ? (
        <MiniMonth
          cells={item.monthCells}
          color={item.color}
          cell={monthCell}
          cellGap={monthGap}
        />
      ) : null}
      {period === 'year' && item.yearWeeks ? (
        <MiniGrass weeks={item.yearWeeks} width={yearWidth} maxHeight={rowHeight - 2} />
      ) : null}

      {showCount ? (
        <Text
          numberOfLines={1}
          style={[
            styles.itemCount,
            {
              color: item.isGoalReached ? item.color : colors.secondaryLabel,
              fontSize: metrics.count,
              minWidth: 44,
            },
          ]}
        >
          {item.count}/{item.denominator}
          {unit}
        </Text>
      ) : null}
    </View>
  );
}

function WeekDots({ item, dot }: { item: WidgetStatsItem; dot: number }) {
  const { colors } = useTheme();
  const days = item.completedDays ?? [];

  return (
    <View style={[styles.dots, { gap: Math.max(1.5, dot * 0.28) }]}>
      {days.map((done, index) => (
        <View
          key={`${item.id}-${index}`}
          style={{
            width: dot,
            height: dot,
            borderRadius: dot * 0.35,
            backgroundColor: done ? item.color : 'transparent',
            borderWidth: 1,
            borderColor: done ? item.color : colors.hairline,
          }}
        />
      ))}
    </View>
  );
}

/** 월간 미니 그리드 — 7열 사각박스, 완료한 날은 루틴 포인트 컬러 */
function MiniMonth({
  cells,
  color,
  cell,
  cellGap,
}: {
  cells: Array<WidgetMonthCell | null>;
  color: string;
  cell: number;
  cellGap: number;
}) {
  const { colors } = useTheme();

  return (
    <View style={[styles.monthGrid, { width: (cell + cellGap) * 7, rowGap: cellGap }]}>
      {cells.map((day, index) =>
        day ? (
          <View
            key={day.dateKey}
            style={{
              width: cell,
              height: cell,
              marginRight: cellGap,
              borderRadius: Math.max(1, cell * 0.26),
              backgroundColor: day.done ? color : colors.track,
              opacity: !day.done && day.isFuture ? 0.45 : 1,
              borderWidth: day.isToday ? 1 : 0,
              borderColor: colors.tint,
            }}
          />
        ) : (
          <View
            key={`empty-${index}`}
            style={{ width: cell, height: cell, marginRight: cellGap }}
          />
        ),
      )}
    </View>
  );
}

/** 연간 미니 잔디 — 열 = 한 주, 행 = 월~일 */
function MiniGrass({
  weeks,
  width,
  maxHeight,
}: {
  weeks: WidgetYearWeek[];
  width: number;
  maxHeight: number;
}) {
  const { colors } = useTheme();
  const gapRatio = 0.22;
  const byWidth = width / Math.max(1, weeks.length + (weeks.length - 1) * gapRatio);
  const cell = Math.max(1, Math.min(5, byWidth, Math.max(1, (maxHeight - 2) / 7)));
  const gap = Math.max(0.5, cell * gapRatio);

  return (
    <View style={[styles.grassRow, { gap }]}>
      {weeks.map((week) => (
        <View key={week.weekKey} style={{ gap }}>
          {week.days.map((day) => (
            <View
              key={day.dateKey}
              style={{
                width: cell,
                height: cell,
                borderRadius: Math.max(0.5, cell / 4),
                backgroundColor: day.done ? colors.tint : colors.track,
                opacity: !day.inYear ? 0 : !day.done && day.isFuture ? 0.4 : 1,
              }}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  headerText: {
    flex: 1,
  },
  headerNumber: {
    alignItems: 'flex-end',
  },
  widgetTitle: {
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  widgetSubtitle: {
    fontWeight: '600',
    marginTop: 1,
  },
  badge: {
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  percentText: {
    fontWeight: '800',
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
  },
  headerCount: {
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  barTrack: {
    width: '100%',
    borderRadius: 999,
    overflow: 'hidden',
  },
  list: {
    flexDirection: 'column',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  itemEmoji: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: {
    flex: 1,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  itemCount: {
    fontWeight: '800',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  grassRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  emptyText: {
    fontWeight: '500',
    paddingHorizontal: 2,
    paddingVertical: 4,
  },
  footer: {
    fontWeight: '600',
    paddingHorizontal: 3,
  },
});

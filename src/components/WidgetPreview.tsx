import { memo, useMemo, useState } from 'react';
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

import { emojiFont } from '../constants/emojiFont';

import {
  isRestOn,
  type WidgetMonthCell,
  type WidgetRoutineItem,
  type WidgetStatsItem,
  type WidgetStatsPayload,
  type WidgetTodayPayload,
  type WidgetYearWeek,
} from '../storage/widgetSnapshot';
import { WIDGET_SIZE_ASPECT, statsGridColumns, type WidgetSize } from '../storage/widgetSettings';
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
 *
 * 두 위젯은 제목 글자 크기를 같은 값(metrics.title)으로 써서, 나란히 놓였을 때
 * `이번 달 달성`과 `오늘의 루틴`이 같은 크기로 보이게 한다.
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
  /** 제목 + 날짜 두 줄짜리 헤더 높이 (줄 수를 셀 때 뺀다) */
  headerHeight: number;
  /** '+N개 더 있어요' 한 줄 높이 */
  footerHeight: number;
  /** 루틴 한 줄의 최대 높이 — 남는 높이가 있어도 이보다 커지지 않는다 (컴팩트하게 위에서부터) */
  maxRowHeight: number;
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
    headerHeight: 26,
    footerHeight: 11,
    maxRowHeight: 28,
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
    headerHeight: 30,
    footerHeight: 12,
    maxRowHeight: 34,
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
    headerHeight: 33,
    footerHeight: 14,
    maxRowHeight: 34,
  },
};

/** 대형 위젯 2열 그리드 사이 간격 */
const GRID_COLUMN_GAP = 8;
/** 대형 위젯 2열 그리드의 줄 사이 간격 — 8줄(16개)까지 카드 안에 넣기 위해 좁게 */
const GRID_ROW_GAP = 3;
/** 2열 칸 안의 글자·체크 크기 (16개를 넘치지 않게 컴팩트하게) */
const CELL = {
  emoji: 12,
  emojiWidth: 18,
  title: 11.5,
  check: 15,
  gap: 4,
} as const;
/** 월간 미니 표시의 열·줄 — 기본은 1~31일을 두 줄(16열)로, 소형은 더 좁은 세 줄(11열)로 접는다 */
const MONTH_LAYOUT = {
  wide: { columns: 16, rows: 2 },
  narrow: { columns: 11, rows: 3 },
} as const;
/** 위젯 카드 테두리 두께 — 안쪽 폭을 계산할 때도 빼야 목록이 카드 밖으로 넘치지 않는다 */
const SHELL_BORDER = StyleSheet.hairlineWidth * 2;

/** 미리보기 카드의 실제 픽셀 폭 (화면 폭 기준) */
function useWidgetBox(size: WidgetSize) {
  const { width } = useWindowDimensions();
  const container = width - SCREEN_PADDING * 2;
  const boxWidth = size === 'small' ? Math.round(container * 0.46) : container;
  return {
    boxWidth,
    aspect: WIDGET_SIZE_ASPECT[size],
    // 테두리(border)는 폭 안쪽에서 그려지므로 패딩과 함께 빼 준다.
    innerWidth: boxWidth - METRICS[size].padding * 2 - SHELL_BORDER * 2,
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
    borderWidth: SHELL_BORDER,
    padding: metrics.padding,
    gap: metrics.gap,
    backgroundColor: colors.widget,
    borderColor: colors.widgetBorder,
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
  const { boxWidth, aspect, innerWidth } = useWidgetBox(size);

  // 대형은 2열 그리드 (2열 × 9줄 = 18개)
  const isGrid = size === 'large';
  const columns = isGrid ? 2 : 1;
  const count = payload.items.length;
  const rowCount = Math.max(1, Math.ceil(count / columns));
  const rowGap = isGrid ? GRID_ROW_GAP : metrics.rowGap;
  const footerHeight = payload.hiddenCount > 0 ? metrics.footerHeight + metrics.gap : 0;
  const cardHeight = boxWidth / aspect;
  const listHeight = Math.max(
    0,
    cardHeight - metrics.padding * 2 - metrics.headerHeight - metrics.gap - footerHeight,
  );

  // ★ 줄 높이를 남는 높이로 나누지 않는다 (예전에는 flex 로 나눠 두 줄이 화면을 꽉 채웠다).
  //   같은 높이의 컴팩트한 줄을 위에서부터 차곡차곡 쌓고, 공간이 남으면 아래를 비워 둔다.
  const rowHeight = Math.max(
    0,
    Math.min(metrics.maxRowHeight, (listHeight - rowGap * (rowCount - 1)) / rowCount),
  );
  const cellWidth = isGrid ? Math.floor((innerWidth - GRID_COLUMN_GAP) / 2) : innerWidth;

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
            {payload.completedToday}/{payload.progressTotal ?? payload.totalCount}
          </Text>
        </View>
      </View>

      {count === 0 ? (
        <Text
          style={[styles.emptyText, { color: colors.secondaryLabel, fontSize: metrics.rowTitle }]}
        >
          표시할 루틴이 없어요.
        </Text>
      ) : (
        <View
          style={[
            styles.list,
            {
              height: listHeight,
              flexDirection: isGrid ? 'row' : 'column',
              flexWrap: isGrid ? 'wrap' : 'nowrap',
              rowGap,
              columnGap: isGrid ? GRID_COLUMN_GAP : 0,
              // ★ 위젯 크기에 비해 항목이 적어도 위·아래로 고르게 나뉘어 보이도록 가운데 정렬
              //   (예전에는 위에서부터 채우고 아래를 비워 두어 하단 여백이 크게 남았다).
              alignContent: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
            },
          ]}
        >
          {payload.items.map((item) => (
            <TodayWidgetItem
              key={item.id}
              item={item}
              metrics={metrics}
              width={cellWidth}
              height={rowHeight}
              compact={isGrid}
              onToggle={onToggle}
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

const TodayWidgetItem = memo(function TodayWidgetItem({
  item,
  metrics,
  width,
  height,
  compact,
  onToggle,
}: {
  item: WidgetRoutineItem;
  metrics: Metrics;
  /** 칸 폭 (2열이면 반쪽, 1열이면 전체) */
  width: number;
  /** 칸 높이 — 고정 컴팩트 높이 */
  height: number;
  /** 2열 그리드처럼 더 촘촘한 글자를 쓰는지 */
  compact: boolean;
  onToggle: (routineId: string) => void;
}) {
  const { colors } = useTheme();
  const emojiSize = compact ? CELL.emoji : metrics.emoji;
  const emojiWidth = compact ? CELL.emojiWidth : metrics.emojiBox;
  const titleSize = compact ? CELL.title : metrics.rowTitle;
  const checkSize = compact ? CELL.check : metrics.check;

  return (
    <Pressable
      onPress={() => onToggle(item.id)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: item.isCompletedToday }}
      accessibilityLabel={`${item.title} 체크`}
      style={({ pressed }) => [
        styles.itemRow,
        {
          width,
          height,
          gap: compact ? CELL.gap : Math.max(5, metrics.rowTitle * 0.55),
          paddingHorizontal: 2,
          // 쉬는 날(안 함)은 흐리게 — 루틴 화면과 같은 규칙
          opacity: pressed ? 0.55 : item.isRestToday ? 0.45 : 1,
        },
      ]}
    >
      <Text style={[{ fontSize: emojiSize, width: emojiWidth, textAlign: 'center' }, emojiFont()]}>
        {item.emoji}
      </Text>
      <Text
        numberOfLines={1}
        style={[
          styles.itemTitle,
          {
            color: item.isCompletedToday ? colors.secondaryLabel : colors.label,
            fontSize: titleSize,
            lineHeight: titleSize * 1.25,
            textDecorationLine: item.isCompletedToday ? 'line-through' : 'none',
          },
        ]}
      >
        {item.title}
      </Text>
      <CheckCircle completed={item.isCompletedToday} color={item.color} size={checkSize} />
    </Pressable>
  );
});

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

  // 대형은 그리드 — 한 칸에 이모지·이름·기간 시각화를 모두 넣는다.
  // 월간은 하루가 작은 정사각 타일 하나라 3열 × 5줄 = 15개까지, 주간·연간은 2열.
  const isGrid = size === 'large';
  const columns = statsGridColumns(size, payload.period);
  const rows = Math.max(1, Math.ceil(count / columns));
  const gridRowGap = isGrid ? GRID_ROW_GAP : metrics.rowGap;
  const cellWidth = isGrid
    ? Math.floor((availableWidth - GRID_COLUMN_GAP * (columns - 1)) / columns)
    : undefined;
  const fallbackHeight = (boxWidth - metrics.padding * 2) * 0.72;
  const cellHeight = isGrid
    ? ((itemsBox.height > 0 ? itemsBox.height : fallbackHeight) - gridRowGap * (rows - 1)) / rows
    : undefined;

  // 대형 월간: 제목·기간·일자·퍼센트를 한 줄에 같은 높이로 — 아래 루틴 칸에 자리를 더 준다
  const oneLine = isGrid && payload.period === 'month';
  const shortRange = payload.rangeLabel.replace(/^\d{4}년\s*/, '').replace(' · ', ' ');

  return (
    <View
      style={[
        widgetShellStyle(boxWidth, aspect, metrics, colors),
        oneLine ? { paddingTop: metrics.padding - 3, gap: 6 } : null,
      ]}
    >
      {oneLine ? (
        <View style={[styles.header, styles.headerOneLine, { gap: 6 }]}>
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
              { flex: 1, marginTop: 0, color: colors.secondaryLabel, fontSize: metrics.subtitle },
            ]}
          >
            {shortRange}
          </Text>
          <Text
            numberOfLines={1}
            style={[styles.headerCount, { color: colors.secondaryLabel, fontSize: 10.5 }]}
          >
            {payload.completedTotal}/{payload.denominatorTotal}
          </Text>
          <Text style={[styles.percentText, { color: colors.label, fontSize: metrics.title }]}>
            {percent}%
          </Text>
        </View>
      ) : (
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
          {/* 우상단: 달성 일자와 퍼센트를 **한 줄**로 나란히 (퍼센트는 크게, 일자는 작게 같은 baseline).
            소형은 자리가 없어 퍼센트만 보여 준다. */}
          <View style={styles.headerNumberRow}>
            {size !== 'small' ? (
              <Text
                numberOfLines={1}
                style={[
                  styles.headerCount,
                  { color: colors.secondaryLabel, fontSize: metrics.count },
                ]}
              >
                {payload.completedTotal}/{payload.denominatorTotal}
              </Text>
            ) : null}
            <Text style={[styles.percentText, { color: colors.label, fontSize: metrics.percent }]}>
              {percent}%
            </Text>
          </View>
        </View>
      )}

      <View
        style={[
          styles.barTrack,
          { height: oneLine ? 3.5 : metrics.barHeight, backgroundColor: colors.track },
        ]}
      >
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
          style={[
            styles.list,
            { flex: 1, rowGap: gridRowGap },
            isGrid
              ? { flexDirection: 'row', flexWrap: 'wrap', columnGap: GRID_COLUMN_GAP }
              : { flexDirection: 'column' },
          ]}
          onLayout={handleItemsLayout}
        >
          {payload.items.map((item) =>
            isGrid && cellWidth !== undefined && cellHeight !== undefined ? (
              <StatsWidgetCell
                key={item.id}
                item={item}
                metrics={metrics}
                period={payload.period}
                unit={payload.unit}
                width={cellWidth}
                height={cellHeight}
              />
            ) : (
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
            ),
          )}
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

const StatsWidgetItem = memo(function StatsWidgetItem({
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
  // 월간은 타일이 곧 달성 일자라 `0/26일` 글자를 쓰지 않는다 (주간·연간은 주간 목표를 함께 보여 준다).
  const showCount = size !== 'small' && period !== 'month';
  const gap = Math.max(3, metrics.rowTitle * 0.4);
  const paddingH = Math.max(4, metrics.padding * 0.4);
  const countWidth = 44;

  // 월간은 1~31일을 작은 정사각형 여러 줄로 접어 그린다.
  // 소형(1:1)은 카드가 좁아 16열이면 제목 자리를 다 잡아먹으므로 11열×3줄로 더 좁게 접는다.
  const monthLayout = size === 'small' ? MONTH_LAYOUT.narrow : MONTH_LAYOUT.wide;
  const monthGap = 1;
  const monthCell = Math.max(
    2,
    Math.min(
      size === 'small' ? 3.4 : size === 'medium' ? 5.5 : 6,
      (rowHeight - 4 - monthGap * (monthLayout.rows - 1)) / monthLayout.rows,
    ),
  );
  const monthWidth = monthCell * monthLayout.columns + monthGap * (monthLayout.columns - 1);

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
    Math.min(size === 'small' ? 6.5 : size === 'medium' ? 8.5 : 10, (rowHeight - 12) * 0.5),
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
          },
        ]}
      >
        <Text style={[{ fontSize: metrics.emoji }, emojiFont()]}>{item.emoji}</Text>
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

      {period === 'week' && item.completedDays ? <WeekDots item={item} dot={weekDot} /> : null}
      {period === 'month' && item.monthCells ? (
        <MonthDots
          cells={item.monthCells}
          restDays={item.restDays}
          color={item.color}
          width={monthWidth}
          maxHeight={rowHeight - 2}
          maxCell={monthCell}
          columns={monthLayout.columns}
          rows={monthLayout.rows}
        />
      ) : null}
      {period === 'year' && item.yearWeeks ? (
        <MiniGrass
          weeks={item.yearWeeks}
          restDays={item.restDays}
          color={item.color}
          width={yearWidth}
          maxHeight={rowHeight - 2}
        />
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
});

/**
 * 대형 달성률 위젯의 한 칸 (그리드).
 * 위: 이모지 + 이름 / 아래: 기간 시각화(주간 도트 · 월간 타일 · 연간 잔디).
 *
 * 월간은 달성 일자(`0/26일`) 글자를 빽빼고, 정사각 타일을 이모지 아래에 왼쪽부터 채운다.
 */
const StatsWidgetCell = memo(function StatsWidgetCell({
  item,
  metrics,
  period,
  unit,
  width,
  height,
}: {
  item: WidgetStatsItem;
  metrics: Metrics;
  period: WidgetStatsPayload['period'];
  unit: '회' | '일';
  width: number;
  height: number;
}) {
  const { colors } = useTheme();
  const paddingH = Math.max(4, metrics.padding * 0.35);
  const paddingV = Math.max(2, metrics.rowGap * 0.5);
  const innerWidth = Math.max(20, width - paddingH * 2);
  // 칸이 넉넉하면 글자를 한 단계 키워 읽기 쉽게 한다.
  const roomy = height >= 46;
  const topRow = roomy ? 17 : 15;
  // 하루 목표 횟수 루틴(월간): 칸 아래에 '오늘 2/3 이상' 한 줄
  const daily = period === 'month' ? item.daily : undefined;
  const dailyRow = daily ? 13 : 0;
  const vizHeight = Math.max(6, height - paddingV * 2 - topRow - 3 - (daily ? dailyRow + 3 : 0));
  // 월간은 타일이 곧 달성 일자라 개수 글자를 쓰지 않는다 (주간·연간은 주간 목표를 함께 보여 준다).
  const showCount = period !== 'month';
  // 주간 도트는 칸 폭과 높이 중 작은 쪽에 맞춘다.
  const weekDot = Math.max(3, Math.min(10, (innerWidth - 1.6 * 6) / 7, vizHeight));

  // 월간도 같은 점 모양 — 16열 × 2줄짜리 작은 정사각 타일 (이모지 아래에 왼쪽 정렬)
  const monthCell = Math.max(2, Math.min(6, vizHeight <= 0 ? 2 : (vizHeight - 1) / 2));
  return (
    <View
      style={{
        width,
        height,
        paddingHorizontal: paddingH,
        paddingVertical: paddingV,
        gap: 3,
        justifyContent: 'flex-start',
      }}
    >
      <View style={styles.cellTop}>
        <Text
          style={[
            { fontSize: roomy ? 13 : 12, width: roomy ? 18 : 16, textAlign: 'center' },
            emojiFont(),
          ]}
        >
          {item.emoji}
        </Text>
        <Text
          numberOfLines={1}
          style={[styles.itemTitle, { flex: 1, color: colors.label, fontSize: roomy ? 12 : 11.5 }]}
        >
          {item.title}
        </Text>
        {showCount ? (
          <Text
            numberOfLines={1}
            style={[
              styles.cellCount,
              {
                color: item.isGoalReached ? item.color : colors.secondaryLabel,
                fontSize: roomy ? 10 : 9.5,
              },
            ]}
          >
            {item.count}/{item.denominator}
            {unit}
          </Text>
        ) : null}
      </View>

      <View style={[styles.cellViz, period === 'month' ? styles.cellVizLeft : null]}>
        {period === 'week' && item.completedDays ? <WeekDots item={item} dot={weekDot} /> : null}
        {period === 'month' && item.monthCells ? (
          <MonthDots
            cells={item.monthCells}
            restDays={item.restDays}
            color={item.color}
            width={innerWidth}
            maxHeight={vizHeight}
            maxCell={monthCell}
            columns={MONTH_LAYOUT.wide.columns}
            rows={MONTH_LAYOUT.wide.rows}
            align="left"
            daily={daily}
          />
        ) : null}
        {period === 'year' && item.yearWeeks ? (
          <MiniGrass
            weeks={item.yearWeeks}
            restDays={item.restDays}
            color={item.color}
            width={innerWidth}
            maxHeight={vizHeight}
          />
        ) : null}
      </View>
      {daily ? <DailyLine daily={daily} color={item.color} /> : null}
    </View>
  );
});

/** '오늘 5/8 이상' · '오늘 2/1 이하 · 초과' — 미만 회색, 달성 루틴 색, 초과 빨강 */
const DailyLine = memo(function DailyLine({
  daily,
  color,
}: {
  daily: NonNullable<WidgetStatsItem['daily']>;
  color: string;
}) {
  const { colors } = useTheme();
  const atMost = daily.mode === 'atMost';
  const over = atMost && daily.today > daily.target;
  const reached = atMost ? !over : daily.today >= daily.target;
  const numberColor = over ? colors.danger : reached ? color : colors.label;
  return (
    <Text numberOfLines={1} style={{ fontSize: 9.5, color: colors.secondaryLabel }}>
      오늘{' '}
      <Text style={{ fontWeight: '700', color: numberColor }}>
        {daily.today}/{daily.target}
      </Text>{' '}
      <Text style={over ? { color: colors.danger } : null}>
        {atMost ? '이하' : '이상'}
        {over ? ' · 초과' : ''}
      </Text>
    </Text>
  );
});

const WeekDots = memo(function WeekDots({ item, dot }: { item: WidgetStatsItem; dot: number }) {
  const { colors } = useTheme();
  const days = item.completedDays ?? [];

  return (
    <View style={[styles.dots, { gap: Math.max(1.5, dot * 0.28) }]}>
      {days.map((done, index) => {
        // 월=0 … 일=6 → 일=0 … 토=6. 쉬는 날(안 함)은 테두리 없는 옅은 칸
        const resting = !done && (item.restDays?.includes((index + 1) % 7) ?? false);
        return (
          <View
            key={`${item.id}-${index}`}
            style={{
              width: dot,
              height: dot,
              borderRadius: dot * 0.35,
              backgroundColor: done ? item.color : resting ? colors.track : 'transparent',
              borderWidth: 1,
              borderColor: done ? item.color : resting ? 'transparent' : colors.hairline,
              opacity: resting ? 0.45 : 1,
            }}
          />
        );
      })}
    </View>
  );
});

/**
 * 월간 미니 표시 — 1일~말일을 **작은 정사각형 여러 줄**로 접어 보여 준다 (기본 16열 × 2줄, 소형 11열 × 3줄).
 *
 * 예전에는 7열 × 5~6줄짜리 가로로 넓은 사각박스라서 루틴 한 줄의 높이가 크게 잡혔고,
 * 그만큼 위젯에 들어가는 루틴 수가 적었다. 이제 하루를 점 하나로 줄여 몇 줄에 모아
 * 연간 잔디와 같은 인상(작은 정사각형)을 주면서, 같은 높이에 더 많은 루틴이 들어간다.
 * 날짜 순서대로 왼쪽 위에서부터 채우며, 오늘은 포인트 색 테두리로 표시한다.
 */
const MonthDots = memo(function MonthDots({
  cells,
  color,
  width,
  maxHeight,
  maxCell,
  columns,
  rows,
  align = 'right',
  restDays,
  daily,
}: {
  cells: Array<WidgetMonthCell | null>;
  /** 하루 목표 횟수 루틴: 덜 한 날은 채운 만큼 아래부터, '이하'를 넘긴 날은 빨간 테두리 */
  daily?: WidgetStatsItem['daily'];
  /** 쉬는 요일 (0=일 ~ 6=토) — 안 한 쉬는 날은 미래 칸처럼 옅게 */
  restDays?: number[];
  color: string;
  width: number;
  maxHeight: number;
  /** 규격별 칸 최대 크기 (이보다 커지지 않게) */
  maxCell: number;
  /** 한 줄에 며칠씩 놓을지 */
  columns: number;
  rows: number;
  /** 타일 줄을 어느 쪽에 붙일지 — 그리드 칸에서는 이모지 아래(왼쪽)에 붙인다 */
  align?: 'left' | 'right';
}) {
  const { colors } = useTheme();

  /** 달 시작 전 빈칸(null)은 빼고 1~말일만 날짜 순서대로 */
  const days = useMemo(
    () => cells.filter((cell): cell is WidgetMonthCell => cell !== null),
    [cells],
  );

  const gap = 1;
  const cell = Math.max(
    1.5,
    Math.min(
      maxCell,
      (width - gap * (columns - 1)) / columns,
      (maxHeight - gap * (rows - 1)) / rows,
    ),
  );
  const gridWidth = cell * columns + gap * (columns - 1);

  return (
    <View
      style={{
        width: Math.max(width, gridWidth),
        alignItems: align === 'left' ? 'flex-start' : 'flex-end',
        gap,
      }}
    >
      {Array.from({ length: rows }, (_, rowIndex) => (
        <View key={`row-${rowIndex}`} style={{ flexDirection: 'row', gap }}>
          {Array.from({ length: columns }, (_, columnIndex) => {
            const day = days[rowIndex * columns + columnIndex];
            if (!day) {
              return (
                <View
                  key={`empty-${rowIndex}-${columnIndex}`}
                  style={{ width: cell, height: cell }}
                />
              );
            }
            const count = day.isToday && daily ? daily.today : (day.count ?? 0);
            const over =
              !!daily && daily.mode === 'atMost' && !day.isFuture && count > daily.target;
            const partial =
              !!daily && daily.mode === 'atLeast' && !day.done && !day.isFuture && count > 0
                ? Math.min(1, count / daily.target)
                : 0;
            const radius = Math.max(0.8, cell * 0.28);
            return (
              <View
                key={day.dateKey}
                style={{
                  width: cell,
                  height: cell,
                  borderRadius: radius,
                  backgroundColor: day.done ? color : over ? colors.danger + '40' : colors.track,
                  opacity:
                    !day.done && !over && (day.isFuture || isRestOn(restDays, day.dateKey))
                      ? 0.45
                      : 1,
                  borderWidth: day.isToday || over ? 1 : 0,
                  // 오늘 칸 테두리는 그 루틴의 포인트 색 (홈 화면 위젯과 동일), 넘친 날은 빨강
                  borderColor: over ? colors.danger : color,
                  overflow: 'hidden',
                  justifyContent: 'flex-end',
                }}
              >
                {partial > 0 ? (
                  <View style={{ height: `${partial * 100}%`, backgroundColor: color }} />
                ) : null}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
});

/** 연간 미니 잔디 — 열 = 한 주, 행 = 월~일 */
const MiniGrass = memo(function MiniGrass({
  weeks,
  color,
  width,
  maxHeight,
  restDays,
}: {
  weeks: WidgetYearWeek[];
  color: string;
  width: number;
  maxHeight: number;
  /** 쉬는 요일 (0=일 ~ 6=토) — 안 한 쉬는 날은 미래 칸처럼 옅게 */
  restDays?: number[];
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
                backgroundColor: day.done ? color : colors.track,
                opacity: !day.inYear
                  ? 0
                  : !day.done && (day.isFuture || isRestOn(restDays, day.dateKey))
                    ? 0.4
                    : 1,
              }}
            />
          ))}
        </View>
      ))}
    </View>
  );
});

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
  headerOneLine: {
    alignItems: 'baseline',
  },
  headerNumberRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
    flexShrink: 0,
  },
  widgetTitle: {
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  widgetSubtitle: {
    fontWeight: '400',
    marginTop: 1,
  },
  badge: {
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  percentText: {
    fontWeight: '700',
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
  },
  itemEmoji: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: {
    flex: 1,
    // 홈 화면 오늘의 루틴 위젯 항목과 같은 굵기
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  itemCount: {
    fontWeight: '700',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  cellTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cellCount: {
    fontWeight: '700',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  cellViz: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  cellVizLeft: {
    alignItems: 'flex-start',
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

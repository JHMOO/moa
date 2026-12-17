import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { emojiFont } from '../constants/emojiFont';
import type {
  WidgetMonthCell,
  WidgetRoutineItem,
  WidgetStatsItem,
  WidgetStatsPayload,
  WidgetTodayPayload,
  WidgetYearWeek,
} from '../storage/widgetSnapshot';
import { useTheme } from '../theme';

/**
 * 통일 디자인 위젯 미리보기 — targets/widget/MoaUnified.swift 와 같은 규격.
 *
 * 한 줄 헤더(제목·기간·n/m·%) + 3.5pt 바, 아래는 타일 격자(소 1열, 그 밖 3열).
 * 타일: 이모지·이름 / 기간 시각화 / 횟수 루틴은 '오늘 n/m 이상|이하'.
 * 크기는 실제 iOS 위젯의 pt 그대로 그린다.
 */

export type PreviewSize = 'small' | 'medium' | 'large' | 'xl';
export type PreviewKind = 'today' | 'week' | 'month' | 'year';

export const PREVIEW_DIMENSIONS: Record<PreviewSize, { width: number; height: number }> = {
  small: { width: 158, height: 158 },
  medium: { width: 338, height: 158 },
  large: { width: 338, height: 354 },
  xl: { width: 338, height: 556 },
};

export interface DailyInfo {
  target: number;
  mode: 'atLeast' | 'atMost';
  today: number;
}

const PAD: Record<PreviewSize, number> = { small: 12, medium: 12, large: 15, xl: 15 };
const TITLE: Record<PreviewSize, number> = { small: 12, medium: 14, large: 15, xl: 15 };
const TILE: Record<PreviewKind, number> = { today: 27, week: 47, month: 47, year: 31 };
const GAP: Record<PreviewKind, number> = { today: 4, week: 5, month: 5, year: 5 };
const COLUMN_GAP = 8;
const FOOTER = 11;

export function tileHeight(kind: PreviewKind, size: PreviewSize) {
  const shrink = (kind === 'week' || kind === 'month') && (size === 'small' || size === 'medium');
  return TILE[kind] - (shrink ? 4 : 0);
}

/** 남은 높이에 들어가는 줄 수로 개수·줄 간격을 정한다 (Swift 와 같은 계산) */
export function gridLayout(
  kind: PreviewKind,
  size: PreviewSize,
  bodyHeight: number,
  count: number,
) {
  const columns = size === 'small' ? 1 : 3;
  const tile = tileHeight(kind, size);
  const gap = GAP[kind];
  let rows = Math.max(1, Math.floor((bodyHeight + gap) / (tile + gap)));
  let capacity = rows * columns;
  const overflow = count > capacity;
  if (overflow) {
    rows = Math.max(1, Math.floor((bodyHeight - FOOTER + gap) / (tile + gap)));
    capacity = rows * columns;
  }
  const shown = Math.min(count, capacity);
  const used = Math.max(1, Math.min(rows, Math.ceil(shown / columns)));
  const avail = bodyHeight - (overflow ? FOOTER : 0);
  let pitch = avail / used;
  if (size === 'xl') pitch = Math.min(pitch, tile + 17);
  return { columns, capacity, shown, pitch, overflow };
}

function useWidgetColors() {
  const { colors, isDark } = useTheme();
  return {
    colors,
    isDark,
    empty: isDark ? '#6F737C' : colors.track,
    future: isDark ? '#3F4249' : colors.track,
    futureOpacity: isDark ? 1 : 0.45,
    barTrack: isDark ? '#3F4249' : colors.track,
    danger: colors.danger,
  };
}

type Palette = ReturnType<typeof useWidgetColors>;

function shortRange(label: string) {
  return label.replace(/^\d{4}년\s*/, '').replace(' · ', ' ');
}

interface Tile {
  id: string;
  title: string;
  emoji: string;
  color: string;
  done: boolean;
  resting: boolean;
  daily?: DailyInfo;
  stats?: WidgetStatsItem;
}

interface Props {
  kind: PreviewKind;
  size: PreviewSize;
  today?: WidgetTodayPayload;
  stats?: WidgetStatsPayload;
  dateLabel: string;
  dailyOf: (id: string) => DailyInfo | undefined;
  todayIndex: number;
  onToggle?: (id: string) => void;
}

export function UnifiedWidgetPreview({
  kind,
  size,
  today,
  stats,
  dateLabel,
  dailyOf,
  todayIndex,
  onToggle,
}: Props) {
  const palette = useWidgetColors();
  const { colors } = palette;
  const { width, height } = PREVIEW_DIMENSIONS[size];
  const pad = PAD[size];
  const titleSize = TITLE[size];

  let title = '';
  let range = '';
  let done = 0;
  let den = 0;
  let ratio = 0;
  let tiles: Tile[] = [];
  if (kind === 'today' && today) {
    title = '오늘의 루틴';
    range = dateLabel;
    done = today.completedToday;
    den = today.progressTotal ?? today.totalCount;
    ratio = den > 0 ? done / den : 0;
    tiles = today.allItems.map((item: WidgetRoutineItem) => ({
      id: item.id,
      title: item.title,
      emoji: item.emoji,
      color: item.color,
      done: item.isCompletedToday,
      resting: !item.isCompletedToday && item.isRestToday === true,
      daily: dailyOf(item.id),
    }));
  } else if (stats) {
    title = stats.title;
    range = shortRange(stats.rangeLabel);
    done = stats.completedTotal;
    den = stats.denominatorTotal;
    ratio = stats.ratio;
    tiles = stats.allItems.map((item) => ({
      id: item.id,
      title: item.title,
      emoji: item.emoji,
      color: item.color,
      done: false,
      resting: false,
      daily: dailyOf(item.id),
      stats: item,
    }));
  }
  const percent = Math.round(ratio * 100);

  // 헤더: 위 패딩 - 3 + 글자 + 바(6 + 3.5) + 6
  const headerHeight = titleSize + 3 + 6 + 3.5 + 6;
  const bodyHeight = height - pad * 2 - headerHeight + 3;
  const layout = gridLayout(kind, size, bodyHeight, tiles.length);
  const innerWidth = width - pad * 2;
  const colWidth = (innerWidth - COLUMN_GAP * (layout.columns - 1)) / layout.columns;
  const shown = tiles.slice(0, layout.shown);
  const hidden = tiles.length - shown.length;
  const rows: Tile[][] = [];
  for (let i = 0; i < shown.length; i += layout.columns) {
    rows.push(shown.slice(i, i + layout.columns));
  }

  return (
    <View
      style={[
        styles.shell,
        {
          width,
          height,
          padding: pad,
          paddingTop: pad - 3,
          backgroundColor: colors.widget,
          borderColor: colors.widgetBorder,
        },
      ]}
    >
      <View style={styles.headRow}>
        <Text
          numberOfLines={1}
          style={[styles.title, { color: colors.label, fontSize: titleSize }]}
        >
          {title}
        </Text>
        {size !== 'small' ? (
          <Text numberOfLines={1} style={[styles.range, { color: colors.secondaryLabel }]}>
            {range}
          </Text>
        ) : null}
        <View style={styles.flex} />
        {size !== 'small' ? (
          <Text style={[styles.fraction, { color: colors.secondaryLabel }]}>
            {done}/{den}
          </Text>
        ) : null}
        <Text style={[styles.title, styles.percent, { color: colors.label, fontSize: titleSize }]}>
          {percent}%
        </Text>
      </View>
      <View style={[styles.bar, { backgroundColor: palette.barTrack }]}>
        <View
          style={[
            styles.barFill,
            { backgroundColor: colors.tint, width: `${Math.min(100, ratio * 100)}%` },
          ]}
        />
      </View>

      {shown.length === 0 ? (
        <Text style={[styles.emptyText, { color: colors.secondaryLabel }]}>
          표시할 루틴이 없어요.
        </Text>
      ) : (
        <View style={{ height: bodyHeight }}>
          {rows.map((row, r) => (
            <View key={r} style={[styles.gridRow, { height: layout.pitch, columnGap: COLUMN_GAP }]}>
              {row.map((tile) => (
                <TileView
                  key={tile.id}
                  tile={tile}
                  kind={kind}
                  width={colWidth}
                  palette={palette}
                  todayIndex={todayIndex}
                  onToggle={onToggle}
                />
              ))}
            </View>
          ))}
          <View style={styles.flex} />
          {hidden > 0 ? (
            <Text style={[styles.footer, { color: colors.secondaryLabel }]}>
              +{hidden}개 더 있어요
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
}

const TileView = memo(function TileView({
  tile,
  kind,
  width,
  palette,
  todayIndex,
  onToggle,
}: {
  tile: Tile;
  kind: PreviewKind;
  width: number;
  palette: Palette;
  todayIndex: number;
  onToggle?: (id: string) => void;
}) {
  const { colors } = palette;
  const checked = kind === 'today' && tile.done;
  return (
    <Pressable
      disabled={!onToggle}
      onPress={() => onToggle?.(tile.id)}
      style={[styles.tile, { width, opacity: tile.resting ? 0.45 : 1 }]}
    >
      <View style={styles.nameRow}>
        {checked ? (
          <View style={styles.iconBox}>
            <View style={[styles.checkDot, { backgroundColor: tile.color }]}>
              <Text style={styles.checkMark}>✓</Text>
            </View>
          </View>
        ) : (
          <Text style={[styles.emoji, emojiFont()]}>{tile.emoji}</Text>
        )}
        <Text
          numberOfLines={1}
          style={[
            styles.name,
            { color: checked ? colors.secondaryLabel : colors.label },
            checked ? styles.strike : null,
          ]}
        >
          {tile.title}
        </Text>
      </View>
      {kind === 'today' ? (
        tile.daily ? (
          <View style={styles.todayCaption}>
            <DailyCaption daily={tile.daily} color={tile.color} palette={palette} />
          </View>
        ) : null
      ) : (
        <View style={styles.visual}>
          {kind === 'week' && tile.stats ? (
            <WeekCells
              item={tile.stats}
              daily={tile.daily}
              width={width}
              palette={palette}
              todayIndex={todayIndex}
            />
          ) : null}
          {kind === 'month' && tile.stats?.monthCells ? (
            <MonthCells
              cells={tile.stats.monthCells.filter((c): c is WidgetMonthCell => c !== null)}
              color={tile.color}
              daily={tile.daily}
              width={width}
              palette={palette}
            />
          ) : null}
          {kind === 'year' && tile.stats?.yearWeeks ? (
            <YearBars
              weeks={tile.stats.yearWeeks}
              color={tile.color}
              restDays={tile.stats.restDays}
              width={width}
              palette={palette}
            />
          ) : null}
          {kind !== 'year' && tile.daily ? (
            <View style={styles.statsCaption}>
              <DailyCaption daily={tile.daily} color={tile.color} palette={palette} />
            </View>
          ) : null}
        </View>
      )}
    </Pressable>
  );
});

/** '오늘 n/m 이상|이하' — 초과면 '이하'만 빨갛게 */
function DailyCaption({
  daily,
  color,
  palette,
}: {
  daily: DailyInfo;
  color: string;
  palette: Palette;
}) {
  const { colors } = palette;
  const atMost = daily.mode === 'atMost';
  const over = atMost && daily.today > daily.target;
  const number = atMost
    ? over
      ? palette.danger
      : color
    : daily.today >= daily.target
      ? color
      : colors.label;
  return (
    <Text numberOfLines={1} style={[styles.caption, { color: colors.secondaryLabel }]}>
      오늘{' '}
      <Text style={[styles.captionBold, { color: number }]}>
        {daily.today}/{daily.target}
      </Text>{' '}
      <Text style={over ? [styles.captionOver, { color: palette.danger }] : null}>
        {atMost ? '이하' : '이상'}
      </Text>
    </Text>
  );
}

function Cell({
  side,
  radius,
  fill,
  fillOpacity = 1,
  partial,
  partialColor,
  outline,
  outlineFill,
}: {
  side: number;
  radius: number;
  fill: string;
  fillOpacity?: number;
  partial?: number;
  partialColor?: string;
  outline?: string;
  outlineFill?: string;
}) {
  return (
    <View style={{ width: side, height: side }}>
      <View
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: radius, backgroundColor: fill, opacity: fillOpacity },
        ]}
      />
      {partial !== undefined && partial > 0 && partialColor ? (
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: Math.max(1, side * Math.min(1, partial)),
            borderRadius: Math.min(radius, (side * partial) / 2),
            backgroundColor: partialColor,
          }}
        />
      ) : null}
      {outline ? (
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              borderRadius: radius,
              borderWidth: 1,
              borderColor: outline,
              backgroundColor: outlineFill ?? 'transparent',
            },
          ]}
        />
      ) : null}
    </View>
  );
}

function WeekCells({
  item,
  daily,
  width,
  palette,
  todayIndex,
}: {
  item: WidgetStatsItem;
  daily?: DailyInfo;
  width: number;
  palette: Palette;
  todayIndex: number;
}) {
  const side = Math.min(11, (width - 8 - 12) / 7);
  const radius = side * 0.3;
  const days = item.completedDays ?? [];
  const counts = item.dayCounts ?? [];
  return (
    <View style={[styles.cells, { columnGap: 2, height: 13, alignItems: 'center' }]}>
      {days.map((done, i) => {
        const isToday = i === todayIndex;
        const future = i > todayIndex;
        const resting = !done && (item.restDays?.includes((i + 1) % 7) ?? false);
        if (future || resting) {
          return (
            <Cell
              key={i}
              side={side}
              radius={radius}
              fill={palette.future}
              fillOpacity={palette.futureOpacity}
            />
          );
        }
        const count = isToday ? (daily?.today ?? 0) : (counts[i] ?? 0);
        const over = daily?.mode === 'atMost' && (isToday ? count > daily.target : !done);
        return (
          <Cell
            key={i}
            side={side}
            radius={radius}
            fill={done ? item.color : palette.empty}
            partial={
              !done && daily && daily.mode === 'atLeast' ? count / Math.max(1, daily.target) : 0
            }
            partialColor={item.color}
            outline={over ? palette.danger : isToday ? item.color : undefined}
            outlineFill={over ? `${palette.danger}4D` : undefined}
          />
        );
      })}
    </View>
  );
}

function MonthCells({
  cells,
  color,
  daily,
  width,
  palette,
}: {
  cells: WidgetMonthCell[];
  color: string;
  daily?: DailyInfo;
  width: number;
  palette: Palette;
}) {
  const side = Math.min(6, (width - 8 - 15) / 16);
  const radius = Math.max(0.5, side * 0.28);
  const rows = [cells.slice(0, 16), cells.slice(16, 32)];
  return (
    <View style={{ rowGap: 1 }}>
      {rows.map((row, r) => (
        <View key={r} style={[styles.cells, { columnGap: 1 }]}>
          {row.map((cell) => {
            if (cell.isFuture && !cell.done) {
              return (
                <Cell
                  key={cell.day}
                  side={side}
                  radius={radius}
                  fill={palette.future}
                  fillOpacity={palette.futureOpacity}
                />
              );
            }
            const count = cell.isToday ? (daily?.today ?? 0) : (cell.count ?? 0);
            const over = daily?.mode === 'atMost' && count > daily.target;
            return (
              <Cell
                key={cell.day}
                side={side}
                radius={radius}
                fill={cell.done ? color : palette.empty}
                partial={
                  !cell.done && daily && daily.mode === 'atLeast'
                    ? count / Math.max(1, daily.target)
                    : 0
                }
                partialColor={color}
                outline={over ? palette.danger : cell.isToday ? color : undefined}
                outlineFill={over ? `${palette.danger}40` : undefined}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** 월별 달성률 (그 달 전체 날 중 쉬는 날·만들기 전 날을 뺀 날 기준 — 이번 달은 아직 차오르는 중) */
export function monthRates(weeks: WidgetYearWeek[], restDays?: number[]) {
  const done = new Array(12).fill(0);
  const total = new Array(12).fill(0);
  let current = 0;
  let seenToday = false;
  for (const week of weeks) {
    for (const day of week.days) {
      if (!day.inYear) continue;
      const month = Number(day.dateKey.slice(5, 7)) - 1;
      if (day.isToday) {
        current = month;
        seenToday = true;
      }
      // 칸은 날짜 순서라 오늘보다 앞의 흐린 칸은 만들기 전 날 — 빼고, 오늘 뒤 남은 날은 분모에 넣는다
      if (day.isFuture && !day.done && !seenToday) continue;
      const weekday = new Date(`${day.dateKey}T12:00:00`).getDay();
      if (!day.done && restDays?.includes(weekday)) continue;
      total[month] += 1;
      if (day.done) done[month] += 1;
    }
  }
  return {
    rates: total.map((t, i) => (t > 0 ? done[i] / t : 0)),
    current,
  };
}

function YearBars({
  weeks,
  color,
  restDays,
  width,
  palette,
}: {
  weeks: WidgetYearWeek[];
  color: string;
  restDays?: number[];
  width: number;
  palette: Palette;
}) {
  const bar = Math.min(6, (width - 8 - 11 * 1.5) / 12);
  const { rates, current } = monthRates(weeks, restDays);
  return (
    <View style={[styles.cells, { columnGap: 1.5, height: 13, alignItems: 'flex-end' }]}>
      {rates.map((rate, m) => (
        <View
          key={m}
          style={{
            width: bar,
            height: 13,
            borderRadius: 1.2,
            overflow: 'hidden',
            justifyContent: 'flex-end',
          }}
        >
          <View
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: m > current ? palette.future : palette.empty,
                opacity: m > current ? palette.futureOpacity : 1,
              },
            ]}
          />
          <View style={{ height: 13 * rate, backgroundColor: color, borderRadius: 1.2 }} />
          {m === current ? (
            <View
              style={[
                StyleSheet.absoluteFill,
                { borderWidth: 0.8, borderColor: color, borderRadius: 1.2 },
              ]}
            />
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    columnGap: 6,
  },
  flex: { flex: 1 },
  title: {
    fontWeight: '700',
    letterSpacing: -0.4,
    flexShrink: 0,
  },
  percent: {
    fontVariant: ['tabular-nums'],
  },
  range: {
    fontSize: 10,
    flexShrink: 1,
  },
  fraction: {
    fontSize: 10.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  bar: {
    height: 3.5,
    borderRadius: 2,
    marginTop: 3,
    marginBottom: 6,
    overflow: 'hidden',
  },
  barFill: {
    height: 3.5,
    borderRadius: 2,
  },
  emptyText: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 4,
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  tile: {
    paddingTop: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 15,
  },
  iconBox: {
    width: 22,
    paddingLeft: 2,
  },
  checkDot: {
    width: 15,
    height: 15,
    borderRadius: 7.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
    lineHeight: 11,
  },
  emoji: {
    width: 22,
    paddingLeft: 3,
    fontSize: 13,
  },
  name: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  strike: {
    textDecorationLine: 'line-through',
  },
  todayCaption: {
    paddingLeft: 22,
    marginTop: 1,
  },
  visual: {
    paddingLeft: 3,
    marginTop: 3,
  },
  statsCaption: {
    marginTop: 3,
    marginLeft: 1,
  },
  caption: {
    fontSize: 9.5,
    fontVariant: ['tabular-nums'],
  },
  captionBold: {
    fontWeight: '700',
  },
  captionOver: {
    fontWeight: '600',
  },
  cells: {
    flexDirection: 'row',
  },
  footer: {
    fontSize: 9,
    fontWeight: '600',
    paddingLeft: 3,
  },
});

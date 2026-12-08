import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { emojiFont } from '../constants/emojiFont';

import { SegmentedControl } from '../components/SegmentedControl';
import { StatsWidgetPreview, TodayWidgetPreview } from '../components/WidgetPreview';
import type { CompletionLog, CountLog, Routine } from '../models/types';
import { isAndroidWidgetAvailable } from '../storage/androidWidget';
import { buildStatsWidgetPayload, buildTodayWidgetPayload } from '../storage/widgetSnapshot';
import {
  WIDGET_PERIOD_OPTIONS,
  isPeriodAllowed,
  normalizeStatsView,
  type WidgetSettings,
  type WidgetSize,
  type WidgetStatsPeriod,
} from '../storage/widgetSettings';
import { SCREEN_PADDING, useTheme } from '../theme';
import { formatKoreanDate, fromDateKey } from '../utils/date';

interface WidgetScreenProps {
  routines: Routine[];
  completions: CompletionLog;
  /** 하루 목표 횟수 루틴의 날짜별 횟수 — 월간 미리보기의 '오늘 n/m'·덜 한 칸 */
  counts?: CountLog;
  todayDateKey: string;
  bottomPadding: number;
  settings: WidgetSettings;
  /** 마지막 스냅샷 저장 시각 (HH:MM:SS) */
  syncedAt: string | null;
  onUpdateSettings: (patch: Partial<WidgetSettings>) => void;
  onToggleRoutine: (routineId: string) => void;
  onSelectAllRoutines: () => void;
  onToggleCompletion: (routineId: string) => void;
}

const PERIOD_SEGMENTS = WIDGET_PERIOD_OPTIONS.map((option) => ({
  key: option.key,
  label: option.label,
}));

const SIZE_LABEL: Record<WidgetSize, string> = {
  small: '소형',
  medium: '중형',
  large: '대형',
};

const ALL_SIZES: WidgetSize[] = ['small', 'medium', 'large'];

const STATS_KINDS: { period: WidgetStatsPeriod; title: string }[] = [
  { period: 'week', title: '이번 주 달성' },
  { period: 'month', title: '이번 달 달성' },
  { period: 'year', title: '올해 달성' },
];

/**
 * 위젯 탭 — 위에서 표시할 루틴·완료 항목을 고르고, 아래에서 홈 화면에 올릴 수 있는
 * 위젯을 종류 × 크기별로 모두 미리 본다. (iOS 는 크기·기간을 홈 화면에서 고른다)
 */
export function WidgetScreen({
  routines,
  completions,
  counts,
  todayDateKey,
  bottomPadding,
  settings,
  syncedAt,
  onUpdateSettings,
  onToggleRoutine,
  onSelectAllRoutines,
  onToggleCompletion,
}: WidgetScreenProps) {
  const { colors } = useTheme();
  const today = useMemo(() => fromDateKey(todayDateKey), [todayDateKey]);
  const dateLabel = formatKoreanDate(today);

  const todayPayloads = useMemo(
    () =>
      ALL_SIZES.map((size) =>
        buildTodayWidgetPayload(routines, completions, { ...settings, todaySize: size }, today),
      ),
    [routines, completions, settings, today],
  );
  const statsPayloads = useMemo(
    () =>
      STATS_KINDS.map(({ period }) =>
        ALL_SIZES.filter((size) => isPeriodAllowed(size, period)).map((size) =>
          buildStatsWidgetPayload(
            routines,
            completions,
            { ...settings, statsSize: size, statsPeriod: period },
            today,
            counts,
          ),
        ),
      ),
    [routines, completions, settings, today, counts],
  );

  const selectedIds = settings.selectedRoutineIds;
  const selectedCount =
    selectedIds === null
      ? routines.length
      : routines.filter((routine) => selectedIds.includes(routine.id)).length;

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.label }]}>위젯</Text>
        <Text style={[styles.sync, { color: colors.tertiaryLabel }]}>
          {syncedAt ? `동기화 ${syncedAt}` : '동기화 준비 중'}
        </Text>
      </View>

      <View style={styles.block}>
        <View style={styles.rowBetween}>
          <Text style={[styles.sectionTitle, { color: colors.label }]}>위젯에 표시할 루틴</Text>
          <Text style={[styles.sectionHint, { color: colors.tertiaryLabel }]}>
            {selectedCount} / {routines.length}개
          </Text>
        </View>
        <View style={styles.chips}>
          {routines.map((routine) => {
            const active = selectedIds === null || selectedIds.includes(routine.id);
            return (
              <Pressable
                key={routine.id}
                onPress={() => onToggleRoutine(routine.id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: active }}
                style={({ pressed }) => [
                  styles.chip,
                  {
                    backgroundColor: active ? colors.label : colors.fill,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <Text style={[styles.chipEmoji, emojiFont()]}>{routine.emoji}</Text>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.chipText,
                    { color: active ? colors.background : colors.secondaryLabel },
                  ]}
                >
                  {routine.title}
                </Text>
              </Pressable>
            );
          })}
          {routines.length > 0 ? (
            <Pressable
              onPress={onSelectAllRoutines}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.chip,
                { backgroundColor: colors.fill, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Text style={[styles.chipText, { color: colors.secondaryLabel }]}>전체 선택</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={styles.rowBetween}>
        <Text style={[styles.sectionTitle, { color: colors.label }]}>완료한 항목 표시</Text>
        <Switch
          value={settings.showCompleted}
          onValueChange={(value) => onUpdateSettings({ showCompleted: value })}
          trackColor={{ false: colors.track, true: colors.tint }}
          thumbColor="#FFFFFF"
          ios_backgroundColor={colors.track}
        />
      </View>

      {isAndroidWidgetAvailable ? (
        <View style={styles.rowBetween}>
          <Text style={[styles.sectionTitle, { color: colors.label }]}>달성률 위젯 기간</Text>
          <View style={styles.control}>
            <SegmentedControl
              segments={PERIOD_SEGMENTS}
              value={settings.statsPeriod}
              onChange={(period) =>
                onUpdateSettings(normalizeStatsView(settings.statsSize, period))
              }
            />
          </View>
        </View>
      ) : null}

      <View style={[styles.divider, { backgroundColor: colors.separator }]} />

      <Text style={[styles.groupTitle, { color: colors.label }]}>오늘의 루틴</Text>
      {todayPayloads.map((payload) => (
        <View key={payload.size} style={styles.preview}>
          <Text style={[styles.sizeLabel, { color: colors.tertiaryLabel }]}>
            {SIZE_LABEL[payload.size]}
          </Text>
          <TodayWidgetPreview
            payload={payload}
            dateLabel={dateLabel}
            onToggle={onToggleCompletion}
          />
        </View>
      ))}

      {STATS_KINDS.map(({ period, title }, index) => (
        <View key={period} style={styles.group}>
          <View style={[styles.divider, { backgroundColor: colors.separator }]} />
          <Text style={[styles.groupTitle, { color: colors.label }]}>{title}</Text>
          {statsPayloads[index].map((payload) => (
            <View key={payload.size} style={styles.preview}>
              <Text style={[styles.sizeLabel, { color: colors.tertiaryLabel }]}>
                {SIZE_LABEL[payload.size]}
              </Text>
              <StatsWidgetPreview payload={payload} />
            </View>
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 10,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingTop: 8,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -1.1,
  },
  sync: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  note: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 17,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 6,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  sectionHint: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  caption: {
    fontSize: 11,
    fontWeight: '500',
    lineHeight: 15,
  },
  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  controlLabel: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  control: {
    width: 168,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 4,
  },
  block: {
    gap: 8,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 30,
    paddingHorizontal: 10,
    borderRadius: 999,
    maxWidth: 170,
  },
  chipEmoji: {
    fontSize: 12,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  group: {
    gap: 12,
  },
  groupTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  preview: {
    gap: 6,
  },
  sizeLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  hint: {
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 16,
    marginTop: 4,
  },
});

import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import type { CompletionLog, Routine } from '../models/types';
import {
  WIDGET_PERIOD_OPTIONS,
  WIDGET_SIZE_OPTIONS,
  WIDGET_STATS_CAPACITY,
  WIDGET_TODAY_CAPACITY,
  isPeriodAllowed,
  normalizeStatsView,
  type WidgetSettings,
  type WidgetSize,
  type WidgetStatsPeriod,
} from '../storage/widgetSettings';
import {
  buildStatsWidgetPayload,
  buildTodayWidgetPayload,
} from '../storage/widgetSnapshot';
import { SCREEN_PADDING, useTheme } from '../theme';
import { formatKoreanDate, fromDateKey } from '../utils/date';
import { GlassSurface } from '../components/Glass';
import { SegmentedControl } from '../components/SegmentedControl';
import { StatsWidgetPreview, TodayWidgetPreview } from '../components/WidgetPreview';

interface WidgetScreenProps {
  routines: Routine[];
  completions: CompletionLog;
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

const SIZE_SEGMENTS = WIDGET_SIZE_OPTIONS.map((option) => ({
  key: option.key,
  label: option.label,
}));

const PERIOD_SEGMENTS = WIDGET_PERIOD_OPTIONS.map((option) => ({
  key: option.key,
  label: option.label,
  smallDisabled: option.smallDisabled,
}));

const SIZE_CAPTION: Record<WidgetSize, string> = {
  small: '소 · 1:1 정사각형',
  medium: '중 · 2:1 가로형',
  large: '대 · 2:2 큰 정사각형',
};

const PERIOD_LABEL: Record<WidgetStatsPeriod, string> = {
  week: '주간',
  month: '월간',
  year: '연간',
};

const PERIOD_CAPTION: Record<WidgetStatsPeriod, string> = {
  week: '월~일 요일 도트',
  month: '한 달 사각박스',
  year: '1년 잔디',
};

/**
 * 위젯 설정 화면.
 *
 * 실제 홈 화면 위젯은 2단계(WidgetKit)에서 붙지만, 그때 쓸 스냅샷과 똑같은
 * 데이터로 만든 미리보기를 여기서 그대로 확인하고 설정할 수 있다.
 *
 * ① 오늘 체크 위젯: 소 | 중 | 대 — 규격이 정하면 개수·배치가 자동으로 맞춰진다.
 * ② 달성률 위젯: 소 | 중 | 대 + 주간 | 월간 | 연간 (소형은 연간 불가).
 */
export function WidgetScreen({
  routines,
  completions,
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

  const todayPayload = useMemo(
    () => buildTodayWidgetPayload(routines, completions, settings, today),
    [routines, completions, settings, today],
  );
  const statsPayload = useMemo(
    () => buildStatsWidgetPayload(routines, completions, settings, today),
    [routines, completions, settings, today],
  );

  const selectedIds = settings.selectedRoutineIds;
  const selectedCount =
    selectedIds === null
      ? routines.length
      : routines.filter((routine) => selectedIds.includes(routine.id)).length;

  const yearDisabled = !isPeriodAllowed(settings.statsSize, 'year');

  const changeStatsSize = (size: WidgetSize) => {
    // 소형으로 줄이면 연간은 자동으로 주간으로 돌아간다.
    onUpdateSettings(normalizeStatsView(size, settings.statsPeriod));
  };

  const changeStatsPeriod = (period: WidgetStatsPeriod) => {
    if (!isPeriodAllowed(settings.statsSize, period)) return;
    onUpdateSettings({ statsPeriod: period });
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={[styles.eyebrow, { color: colors.secondaryLabel }]}>
          홈 화면 위젯 미리보기 · 설정
        </Text>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: colors.label }]}>위젯</Text>
          <Text style={[styles.titleAside, { color: colors.secondaryLabel }]}>
            {syncedAt ? `동기화 ${syncedAt}` : '동기화 준비 중'}
          </Text>
        </View>
      </View>

      <GlassSurface contentStyle={styles.note}>
        <Text style={[styles.noteText, { color: colors.secondaryLabel }]}>
          Expo Go에서는 실제 홈 화면 위젯 대신 이 미리보기로 확인해요.
          <Text style={{ color: colors.label, fontWeight: '700' }}>
            {' '}체크를 누르면 실제 기록도 함께 바뀝니다.
          </Text>
        </Text>
      </GlassSurface>

      <View style={styles.sectionRow}>
        <Text style={[styles.sectionTitle, { color: colors.secondaryLabel }]}>
          ① 오늘 루틴 체크 위젯
        </Text>
        <Text style={[styles.sectionHint, { color: colors.tertiaryLabel }]}>
          {SIZE_CAPTION[settings.todaySize]} · {WIDGET_TODAY_CAPACITY[settings.todaySize]}개
        </Text>
      </View>
      <TodayWidgetPreview
        payload={todayPayload}
        dateLabel={formatKoreanDate(today)}
        onToggle={onToggleCompletion}
      />
      <View style={styles.sizeRow}>
        <Text style={[styles.sizeCaption, { color: colors.secondaryLabel }]}>
          위젯 크기
        </Text>
        <View style={styles.sizeControl}>
          <SegmentedControl
            segments={SIZE_SEGMENTS}
            value={settings.todaySize}
            onChange={(size) => onUpdateSettings({ todaySize: size })}
          />
        </View>
      </View>

      <View style={[styles.sectionRow, { marginTop: 6 }]}>
        <Text style={[styles.sectionTitle, { color: colors.secondaryLabel }]}>
          ② 달성률 위젯
        </Text>
        <Text style={[styles.sectionHint, { color: colors.tertiaryLabel }]}>
          {PERIOD_LABEL[statsPayload.period]} · {statsPayload.completedTotal}/
          {statsPayload.denominatorTotal}
          {statsPayload.unit}
        </Text>
      </View>
      <StatsWidgetPreview payload={statsPayload} />

      <GlassSurface contentStyle={styles.settingsCard}>
        <View style={styles.settingBlock}>
          <View style={styles.settingHead}>
            <Text style={[styles.settingTitle, { color: colors.label }]}>위젯 크기</Text>
            <Text style={[styles.settingValue, { color: colors.secondaryLabel }]}>
              {SIZE_CAPTION[settings.statsSize]} · {WIDGET_STATS_CAPACITY[settings.statsSize]}개
            </Text>
          </View>
          <SegmentedControl
            segments={SIZE_SEGMENTS}
            value={settings.statsSize}
            onChange={changeStatsSize}
          />
        </View>

        <View style={[styles.divider, { backgroundColor: colors.separator }]} />

        <View style={styles.settingBlock}>
          <View style={styles.settingHead}>
            <Text style={[styles.settingTitle, { color: colors.label }]}>기간</Text>
            <Text style={[styles.settingValue, { color: colors.secondaryLabel }]}>
              {PERIOD_CAPTION[statsPayload.period]}
            </Text>
          </View>
          <SegmentedControl
            segments={PERIOD_SEGMENTS.map((segment) => ({
              ...segment,
              disabled: segment.smallDisabled === true && yearDisabled,
            }))}
            value={statsPayload.period}
            onChange={changeStatsPeriod}
          />
          {yearDisabled ? (
            <Text style={[styles.settingDescription, { color: colors.tertiaryLabel }]}>
              소형 위젯은 연간 보기를 지원하지 않아요. 중·대형에서 고를 수 있어요.
            </Text>
          ) : null}
        </View>
      </GlassSurface>

      <Text style={[styles.sectionTitle, { color: colors.secondaryLabel, marginTop: 8, marginLeft: 4 }]}>
        위젯 설정
      </Text>

      <GlassSurface contentStyle={styles.settingsCard}>
        <View style={styles.settingBlock}>
          <View style={styles.settingHead}>
            <Text style={[styles.settingTitle, { color: colors.label }]}>
              위젯에 표시할 루틴
            </Text>
            <Text style={[styles.settingValue, { color: colors.secondaryLabel }]}>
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
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.tintSoft : colors.glassFill,
                      borderColor: active ? colors.tint : colors.hairline,
                    },
                  ]}
                >
                  <Text style={styles.chipEmoji}>{routine.emoji}</Text>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.chipText,
                      { color: active ? colors.label : colors.secondaryLabel },
                    ]}
                  >
                    {routine.title}
                  </Text>
                </Pressable>
              );
            })}
            {routines.length === 0 ? (
              <Text style={[styles.settingValue, { color: colors.secondaryLabel }]}>
                먼저 '오늘' 화면에서 루틴을 추가해 주세요.
              </Text>
            ) : (
              <Pressable
                onPress={onSelectAllRoutines}
                accessibilityRole="button"
                style={[styles.chip, { backgroundColor: colors.glassFill, borderColor: colors.hairline }]}
              >
                <Text style={[styles.chipText, { color: colors.tint }]}>전체 선택</Text>
              </Pressable>
            )}
          </View>
        </View>

        <View style={[styles.divider, { backgroundColor: colors.separator }]} />

        <View style={styles.settingHead}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.settingTitle, { color: colors.label }]}>
              완료한 항목 표시
            </Text>
            <Text style={[styles.settingDescription, { color: colors.secondaryLabel }]}>
              끄면 오늘 이미 끝낸 루틴은 위젯에서 숨겨요.
            </Text>
          </View>
          <Switch
            value={settings.showCompleted}
            onValueChange={(value) => onUpdateSettings({ showCompleted: value })}
            trackColor={{ false: colors.track, true: colors.tint }}
            thumbColor="#FFFFFF"
            ios_backgroundColor={colors.track}
          />
        </View>
      </GlassSurface>

      <Text style={[styles.hint, { color: colors.tertiaryLabel }]}>
        크기·기간을 고르면 미리보기와 위젯 스냅샷이 바로 함께 바뀌어요.
        2단계에서 실제 홈 화면 위젯(소·중·대)이 이 스냅샷을 그대로 읽습니다.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 2,
    gap: 9,
  },
  header: {
    paddingHorizontal: 2,
    paddingTop: 2,
    gap: 0,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '600',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 27,
    fontWeight: '800',
    letterSpacing: -1,
  },
  titleAside: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  note: {
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  noteText: {
    fontSize: 11.5,
    fontWeight: '500',
    lineHeight: 16,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginTop: 2,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  sectionHint: {
    fontSize: 10.5,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  sizeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 4,
    marginTop: 1,
  },
  sizeCaption: {
    fontSize: 12,
    fontWeight: '600',
  },
  sizeControl: {
    width: 156,
  },
  settingsCard: {
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 9,
  },
  settingBlock: {
    gap: 7,
  },
  settingHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  settingTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  settingValue: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  settingDescription: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
    lineHeight: 15,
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
    height: 27,
    paddingHorizontal: 8,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: 160,
  },
  chipEmoji: {
    fontSize: 12,
  },
  chipText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    marginVertical: 1,
  },
  hint: {
    fontSize: 11.5,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 16,
  },
});

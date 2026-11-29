import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { SegmentedControl } from '../components/SegmentedControl';
import { StatsWidgetPreview, TodayWidgetPreview } from '../components/WidgetPreview';
import type { CompletionLog, Routine } from '../models/types';
import { isAndroidWidgetAvailable, isIOSWidgetAvailable } from '../storage/androidWidget';
import { MoaWidget } from '../../modules/moa-widget';
import {
  buildStatsWidgetPayload,
  buildTodayWidgetPayload,
} from '../storage/widgetSnapshot';
import {
  WIDGET_PERIOD_OPTIONS,
  WIDGET_SIZE_OPTIONS,
  WIDGET_TODAY_CAPACITY,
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
  disabled: option.smallDisabled,
}));

const SIZE_CAPTION: Record<WidgetSize, string> = {
  small: '소 · 1:1',
  medium: '중 · 2:1',
  large: '대 · 2:2',
};

const PERIOD_LABEL: Record<WidgetStatsPeriod, string> = {
  week: '주간',
  month: '월간',
  year: '연간',
};

/**
 * 위젯 설정 화면 — 홈 화면 위젯과 같은 데이터로 만든 미리보기 + 설정.
 *
 * ① 오늘 체크 위젯: 소 | 중 | 대 — 규격이 정하면 개수·배치가 자동으로 맞춰진다.
 * ② 달성률 위젯: 소 | 중 | 대 + 주간 | 월간 | 연간 (소형은 연간 불가).
 * 카드 대신 헤어라인 구분선과 회색 면만 쓴다.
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
        <Text style={[styles.title, { color: colors.label }]}>위젯</Text>
        <Text style={[styles.sync, { color: colors.tertiaryLabel }]}>
          {syncedAt ? `동기화 ${syncedAt}` : '동기화 준비 중'}
        </Text>
      </View>

      <Text style={[styles.note, { color: colors.secondaryLabel }]}>
        Expo Go에서는 실제 홈 화면 위젯 대신 이 미리보기로 확인해요.{' '}
        <Text style={{ color: colors.label, fontWeight: '600' }}>
          체크를 누르면 실제 기록도 함께 바뀝니다.
        </Text>
      </Text>

      {isAndroidWidgetAvailable ? (
        <Text style={[styles.note, { color: colors.secondaryLabel }]}>
          안드로이드 빌드에서는 홈 화면에 위젯을 두 개까지 올릴 수 있어요{': '}
          ① 오늘 루틴 체크 ② 달성률. 위젯을 누르면 앱을 열지 않아도 체크가 바뀌고,
          앱으로 돌아오면 기록이 자동으로 합쳐집니다.
        </Text>
      ) : null}

      {isIOSWidgetAvailable ? (
        <Text selectable style={[styles.note, { color: colors.tertiaryLabel, fontSize: 10 }]}>
          {/* 점검용 (위젯 데이터 확인이 끝나면 지운다). syncedAt 이 바뀔 때마다 다시 읽는다. */}
          {syncedAt !== undefined ? readIOSWidgetDebug() : ''}
        </Text>
      ) : null}

      {isIOSWidgetAvailable ? (
        <Text style={[styles.note, { color: colors.secondaryLabel }]}>
          홈 화면을 길게 누르고 + 에서 '모아'를 찾으면 위젯 두 개를 올릴 수 있어요{': '}
          ① 오늘 루틴 체크 ② 달성률. 위젯에서 바로 체크할 수 있고, 앱으로 돌아오면
          기록이 자동으로 합쳐집니다.
        </Text>
      ) : null}

      <View style={styles.sectionHead}>
        <Text style={[styles.sectionTitle, { color: colors.label }]}>
          ① 오늘 루틴 체크
        </Text>
        <Text style={[styles.sectionHint, { color: colors.tertiaryLabel }]}>
          {SIZE_CAPTION[settings.todaySize]} · 최대 {WIDGET_TODAY_CAPACITY[settings.todaySize]}개
        </Text>
      </View>
      <TodayWidgetPreview
        payload={todayPayload}
        dateLabel={formatKoreanDate(today)}
        onToggle={onToggleCompletion}
      />
      <View style={styles.controlRow}>
        <Text style={[styles.controlLabel, { color: colors.secondaryLabel }]}>크기</Text>
        <View style={styles.control}>
          <SegmentedControl
            segments={SIZE_SEGMENTS}
            value={settings.todaySize}
            onChange={(size) => onUpdateSettings({ todaySize: size })}
          />
        </View>
      </View>

      <View style={[styles.divider, { backgroundColor: colors.separator }]} />

      <View style={styles.sectionHead}>
        <Text style={[styles.sectionTitle, { color: colors.label }]}>② 달성률</Text>
        <Text style={[styles.sectionHint, { color: colors.tertiaryLabel }]}>
          {PERIOD_LABEL[statsPayload.period]} · {statsPayload.completedTotal}/
          {statsPayload.denominatorTotal}
          {statsPayload.unit} · 최대 {statsPayload.capacity}개
        </Text>
      </View>
      <StatsWidgetPreview payload={statsPayload} />

      <View style={styles.controlRow}>
        <Text style={[styles.controlLabel, { color: colors.secondaryLabel }]}>크기</Text>
        <View style={styles.control}>
          <SegmentedControl
            segments={SIZE_SEGMENTS}
            value={settings.statsSize}
            onChange={changeStatsSize}
          />
        </View>
      </View>
      <View style={styles.controlRow}>
        <Text style={[styles.controlLabel, { color: colors.secondaryLabel }]}>기간</Text>
        <View style={styles.control}>
          <SegmentedControl
            segments={PERIOD_SEGMENTS.map((segment) => ({
              ...segment,
              disabled: segment.disabled === true && yearDisabled,
            }))}
            value={statsPayload.period}
            onChange={changeStatsPeriod}
          />
        </View>
      </View>
      {yearDisabled ? (
        <Text style={[styles.caption, { color: colors.tertiaryLabel }]}>
          소형 위젯은 연간 보기를 지원하지 않아요. 중·대형에서 고를 수 있어요.
        </Text>
      ) : null}

      <View style={[styles.divider, { backgroundColor: colors.separator }]} />

      <View style={styles.block}>
        <View style={styles.rowBetween}>
          <Text style={[styles.sectionTitle, { color: colors.label }]}>
            위젯에 표시할 루틴
          </Text>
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
                <Text style={styles.chipEmoji}>{routine.emoji}</Text>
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
          {routines.length === 0 ? (
            <Text style={[styles.caption, { color: colors.secondaryLabel }]}>
              먼저 '오늘' 화면에서 루틴을 추가해 주세요.
            </Text>
          ) : (
            <Pressable
              onPress={onSelectAllRoutines}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.chip,
                { backgroundColor: colors.fill, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Text style={[styles.chipText, { color: colors.secondaryLabel }]}>
                전체 선택
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      <View style={[styles.divider, { backgroundColor: colors.separator }]} />

      <View style={styles.rowBetween}>
        <View style={styles.block}>
          <Text style={[styles.sectionTitle, { color: colors.label }]}>
            완료한 항목 표시
          </Text>
          <Text style={[styles.caption, { color: colors.tertiaryLabel }]}>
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

      <Text style={[styles.hint, { color: colors.tertiaryLabel }]}>
        크기·기간을 고르면 미리보기와 위젯 스냅샷이 바로 함께 바뀌어요.{'\n'}
        대형은 체크 18개(2열 × 9줄), 달성률은 주간·연간 8개(2열 × 4줄) · 월간 18개(3열 × 6줄)까지 보여요.
      </Text>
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
  hint: {
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 16,
    marginTop: 4,
  },
});

/** 점검용: 앱이 쓴 위젯 데이터와 위젯이 마지막으로 읽은 내용 */
function readIOSWidgetDebug(): string {
  try {
    // 앞의 빌드 표시로 지금 설치된 앱이 어느 빌드인지 확인한다.
    return `[앱 w10] ${MoaWidget?.debugInfo?.() ?? ''}`;
  } catch {
    return ''
  }
}

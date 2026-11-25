import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddRoutineSheet } from './src/components/AddRoutineSheet';
import { GlassBackdrop } from './src/components/Glass';
import { TabBar, type TabKey } from './src/components/TabBar';
import { useRoutineStore, type RoutineDraft } from './src/hooks/useRoutineStore';
import { useTodayKey } from './src/hooks/useTodayKey';
import { useWidgetSettings } from './src/hooks/useWidgetSettings';
import type { Routine } from './src/models/types';
import { TodayScreen } from './src/screens/TodayScreen';
import { StatsScreen } from './src/screens/StatsScreen';
import { WidgetScreen } from './src/screens/WidgetScreen';
import { buildWidgetSnapshot, writeWidgetSnapshot } from './src/storage/widgetSnapshot';
import { TAB_BAR_GAP, TAB_BAR_HEIGHT, useTheme } from './src/theme';

/**
 * 매일 루틴 체크 앱 — 1단계 (Apple Liquid Glass 디자인)
 *
 * 화면은 세 개다.
 *  - 오늘: 오늘의 루틴을 체크 (햅틱 + 스프링 애니메이션)
 *  - 달성률: 주간 / 월간 / 연간 — 루틴별 달성률과 사각박스(잔디)
 *  - 위젯: 홈 화면 위젯 미리보기 2종 + 위젯 설정
 *
 * 상태·저장은 useRoutineStore, 위젯 설정은 useWidgetSettings,
 * 2단계 위젯이 읽을 JSON은 src/storage/widgetSnapshot.ts 가 만든다.
 */
export default function App() {
  return (
    <SafeAreaProvider>
      <RoutineApp />
    </SafeAreaProvider>
  );
}

function clockLabel(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function RoutineApp() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const todayDateKey = useTodayKey();

  const store = useRoutineStore();
  const widget = useWidgetSettings();

  const [tab, setTab] = useState<TabKey>('today');
  const [isSheetVisible, setSheetVisible] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState<Routine | null>(null);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);

  /** 플로팅 탭바 + 홈 인디케이터에 가리지 않도록 주는 아래 여백 */
  const bottomPadding = useMemo(
    () => TAB_BAR_HEIGHT + TAB_BAR_GAP + insets.bottom + 26,
    [insets.bottom],
  );

  // 루틴/설정이 바뀌면 위젯 스냅샷을 다시 만든다. (연속 변경은 180ms로 묶는다)
  useEffect(() => {
    if (!store.state || !widget.isReady) return;
    const persisted = store.state;
    const timer = setTimeout(() => {
      const snapshot = buildWidgetSnapshot(persisted, widget.settings, new Date());
      writeWidgetSnapshot(snapshot)
        .then(() => setSyncedAt(clockLabel(new Date())))
        .catch((error: unknown) => {
          console.warn('[widget] 스냅샷을 저장하지 못했습니다.', error);
        });
    }, 180);
    return () => clearTimeout(timer);
  }, [store.state, widget.isReady, widget.settings]);

  const openCreateSheet = () => {
    setEditingRoutine(null);
    setSheetVisible(true);
  };

  const openEditSheet = (routine: Routine) => {
    setEditingRoutine(routine);
    setSheetVisible(true);
  };

  const closeSheet = () => {
    setSheetVisible(false);
  };

  const handleSubmit = (draft: RoutineDraft) => {
    if (editingRoutine) {
      store.updateRoutine(editingRoutine.id, draft);
    } else {
      store.addRoutine(draft);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <GlassBackdrop />
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {store.isReady ? (
        <View style={[styles.body, { paddingTop: insets.top }]}>
          {tab === 'today' ? (
            <TodayScreen
              routines={store.routines}
              completions={store.completions}
              todayDateKey={todayDateKey}
              bottomPadding={bottomPadding}
              onToggle={store.toggleCompletion}
              onAdd={openCreateSheet}
              onEdit={openEditSheet}
            />
          ) : tab === 'stats' ? (
            <StatsScreen
              routines={store.routines}
              completions={store.completions}
              todayDateKey={todayDateKey}
              bottomPadding={bottomPadding}
              onEdit={openEditSheet}
            />
          ) : (
            <WidgetScreen
              routines={store.routines}
              completions={store.completions}
              todayDateKey={todayDateKey}
              bottomPadding={bottomPadding}
              settings={widget.settings}
              syncedAt={syncedAt}
              onUpdateSettings={widget.update}
              onToggleRoutine={(routineId) =>
                widget.toggleRoutine(
                  routineId,
                  store.routines.map((routine) => routine.id),
                )
              }
              onSelectAllRoutines={widget.selectAll}
              onToggleCompletion={store.toggleCompletion}
            />
          )}
        </View>
      ) : (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.tint} />
        </View>
      )}

      <TabBar active={tab} bottomInset={insets.bottom} onChange={setTab} />

      <AddRoutineSheet
        visible={isSheetVisible}
        editing={editingRoutine}
        onClose={closeSheet}
        onSubmit={handleSubmit}
        onDelete={store.deleteRoutine}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  body: {
    flex: 1,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

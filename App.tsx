import { StatusBar } from 'expo-status-bar';
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddRoutineSheet } from './src/components/AddRoutineSheet';
import { AddFab, TabBar, type TabKey } from './src/components/TabBar';
import { useAppSettings, type AppSettingsStore } from './src/hooks/useAppSettings';
import { useRoutineStore, type RoutineDraft } from './src/hooks/useRoutineStore';
import { useTodayKey } from './src/hooks/useTodayKey';
import { useWidgetSettings } from './src/hooks/useWidgetSettings';
import type { Routine } from './src/models/types';
import { TodayScreen } from './src/screens/TodayScreen';
import { StatsScreen } from './src/screens/StatsScreen';
import { WidgetScreen } from './src/screens/WidgetScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { buildWidgetSnapshot, writeWidgetSnapshot } from './src/storage/widgetSnapshot';
import { ThemeProvider, floatingBottomPadding, useTheme } from './src/theme';

/**
 * 매일 루틴 체크 앱 — 미니멀 리스트 디자인
 *
 * 화면은 네 개다.
 *  - 오늘: 오늘의 루틴을 체크 (헤어라인 목록 + 동그란 체크)
 *  - 달성률: 주간 표 / 월간 타일 / 연간 도트 매트릭스
 *  - 위젯: 홈 화면 위젯 미리보기 + 위젯 설정
 *  - 설정: 앱 포인트 색상 · 테마(시스템/라이트/다크) · 햅틱
 *
 * 아래에는 폭을 다 쓰는 알약 탭바가 떠 있고, 동그란 + 버튼은 그 바로 위(오른쪽 아래)에 뜬다.
 * 상태·저장은 useRoutineStore, 위젯 설정은 useWidgetSettings,
 * 앱 설정(색·테마)은 useAppSettings가 맡고 ThemeProvider가 모든 화면에 내려 준다.
 * 2단계 위젯이 읽을 JSON은 src/storage/widgetSnapshot.ts 가 만든다.
 */
export default function App() {
  return (
    <SafeAreaProvider>
      <AppRoot />
    </SafeAreaProvider>
  );
}

/** 설정(테마·포인트 색)을 읽어 앱 전체에 입힌다 */
function AppRoot() {
  const appSettings = useAppSettings();
  return (
    <ThemeProvider
      mode={appSettings.settings.themeMode}
      accent={appSettings.settings.accent}
    >
      <RoutineApp appSettings={appSettings} />
    </ThemeProvider>
  );
}

function clockLabel(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function RoutineApp({ appSettings }: { appSettings: AppSettingsStore }) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const todayDateKey = useTodayKey();

  const store = useRoutineStore();
  const widget = useWidgetSettings();

  const [tab, setTab] = useState<TabKey>('today');
  const [isSheetVisible, setSheetVisible] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState<Routine | null>(null);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);

  /** 탭바와 그 위의 + 버튼에 가리지 않도록 주는 아래 여백 */
  const bottomPadding = useMemo(
    () => floatingBottomPadding(insets.bottom),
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

  /** 체크할 때 설정에 따라 가볍게 진동 */
  const handleToggle = (routineId: string) => {
    if (appSettings.settings.haptics) {
      Haptics.selectionAsync().catch(() => {
        // 진동을 지원하지 않는 기기에서는 조용히 넘어간다.
      });
    }
    store.toggleCompletion(routineId);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {store.isReady ? (
        <View style={[styles.body, { paddingTop: insets.top }]}>
          {tab === 'today' ? (
            <TodayScreen
              routines={store.routines}
              completions={store.completions}
              todayDateKey={todayDateKey}
              bottomPadding={bottomPadding}
              onToggle={handleToggle}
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
          ) : tab === 'widget' ? (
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
              onToggleCompletion={handleToggle}
            />
          ) : (
            <SettingsScreen
              settings={appSettings.settings}
              bottomPadding={bottomPadding}
              onUpdate={appSettings.update}
            />
          )}
        </View>
      ) : (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.tint} />
        </View>
      )}

      <TabBar active={tab} bottomInset={insets.bottom} onChange={setTab} />
      {tab !== 'settings' ? (
        <AddFab bottomInset={insets.bottom} onPress={openCreateSheet} />
      ) : null}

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

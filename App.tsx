import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

import { AddRoutineSheet } from './src/components/AddRoutineSheet';
import { TabBar, type TabKey } from './src/components/TabBar';
import {
  useRoutineStore,
  type RoutineDraft,
} from './src/hooks/useRoutineStore';
import { useTodayKey } from './src/hooks/useTodayKey';
import type { Routine } from './src/models/types';
import { TodayScreen } from './src/screens/TodayScreen';
import { WeekScreen } from './src/screens/WeekScreen';
import { useTheme } from './src/theme';

/**
 * 매일 루틴 체크 앱 — 1단계
 *
 * 화면은 두 개다.
 *  - 오늘: 오늘의 루틴을 체크 (햅틱 + 스프링 애니메이션)
 *  - 이번 주: 월~일 요일별 도트와 `n / 목표회` 주간 현황
 *
 * 상태·저장은 useRoutineStore, 날짜 계산은 src/utils 에 모여 있다.
 */
export default function App() {
  return (
    <SafeAreaProvider>
      <RoutineApp />
    </SafeAreaProvider>
  );
}

function RoutineApp() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const todayDateKey = useTodayKey();

  const store = useRoutineStore();
  const [tab, setTab] = useState<TabKey>('today');
  const [isSheetVisible, setSheetVisible] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState<Routine | null>(null);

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
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {store.isReady ? (
        <View style={[styles.body, { paddingTop: insets.top }]}>
          {tab === 'today' ? (
            <TodayScreen
              routines={store.routines}
              completions={store.completions}
              todayDateKey={todayDateKey}
              colors={colors}
              onToggle={store.toggleCompletion}
              onAdd={openCreateSheet}
              onEdit={openEditSheet}
            />
          ) : (
            <WeekScreen
              routines={store.routines}
              completions={store.completions}
              todayDateKey={todayDateKey}
              colors={colors}
              onEdit={openEditSheet}
            />
          )}
        </View>
      ) : (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.tint} />
        </View>
      )}

      <TabBar
        active={tab}
        colors={colors}
        bottomInset={insets.bottom}
        onChange={setTab}
      />

      <AddRoutineSheet
        visible={isSheetVisible}
        editing={editingRoutine}
        colors={colors}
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

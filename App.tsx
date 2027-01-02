import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ActivityIndicator, AppState, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddRoutineSheet } from './src/components/AddRoutineSheet';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { DatePickerSheet } from './src/components/DatePickerSheet';
import { RecordSheet } from './src/components/RecordSheet';
import { rescheduleReminders } from './src/storage/reminders';
import { TabBar, type TabKey } from './src/components/TabBar';
import { useAppSettings, type AppSettingsStore } from './src/hooks/useAppSettings';
import { POINT_COLOR } from './src/storage/appSettings';
import {
  useRoutineStore,
  type RemovedRoutines,
  type RoutineDraft,
} from './src/hooks/useRoutineStore';
import { useTodayKey } from './src/hooks/useTodayKey';
import { useWidgetSettings } from './src/hooks/useWidgetSettings';
import type { Routine } from './src/models/types';
import { RoutineScreen } from './src/screens/RoutineScreen';
import {
  DoneIntensityContext,
  TargetFailedContext,
  type DoneIntensityFn,
  type TargetFailedFn,
} from './src/components/DoneIntensity';
import { doneIntensity as computeIntensity, isTargetFailed } from './src/utils/targets';
import { StatsScreen } from './src/screens/StatsScreen';
import { WidgetScreen } from './src/screens/WidgetScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { takeLegacyHealthWriteIds } from './src/storage/routineStorage';
import { mergeLegacyHealthWrite } from './src/utils/healthSync';
import { drainWidgetToggles, pushWidgetSnapshot } from './src/storage/androidWidget';
import { resumeLiveActivity } from './src/storage/liveActivity';
import { buildWidgetSnapshot } from './src/storage/widgetSnapshot';
import { isHealthUsable, readHealthTotals, requestHealthAccess } from './src/storage/health';
import {
  TAB_BAR_HEIGHT,
  ThemeProvider,
  floatingBottomPadding,
  tabBarBottom,
  useTheme,
} from './src/theme';
import { UndoToast } from './src/components/UndoToast';
import { EMOJI_FONT_MAP, setEmojiFontAvailable } from './src/constants/emojiFont';
import { addDays, fromDateKey, toDateKey, todayKey } from './src/utils/date';

/**
 * 모아 — 매일 루틴을 체크하는 미니멀 리스트 앱
 *
 * 화면은 네 개다.
 *  - 루틴: 그 날의 루틴을 체크 (헤어라인 목록 + 동그란 체크) · 날짜를 골라 과거 기록도 고친다
 *  - 달성률: 주간 표 / 월간 타일 / 연간 도트 매트릭스
 *  - 위젯: 홈 화면 위젯 미리보기 + 위젯 설정
 *  - 설정: 테마(시스템/라이트/다크) · 햅틱 · 테스트용 루틴 채우기
 *
 * 아래에는 폭을 다 쓰는 알약 탭바가 떠 있고, 동그란 + 버튼은 그 바로 위(오른쪽 아래)에 뜬다.
 * 상태·저장은 useRoutineStore, 위젯 설정은 useWidgetSettings,
 * 앱 설정(테마)은 useAppSettings가 맡고 ThemeProvider가 모든 화면에 내려 준다.
 * 2단계 위젯이 읽을 JSON은 src/storage/widgetSnapshot.ts 가 만든다.
 *
 * 루틴 시트는 열릴 때마다 `sheetSession`을 올려 **새로 마운트**한다.
 * 그래서 이전에 열었던 수정/추가 상태나 제출 잠금이 다음 열림에 남지 않는다.
 */
export default function App() {
  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <AppRoot />
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

/** 설정(테마)을 읽어 앱 전체에 입힌다 — 포인트 컬러는 아이콘의 파랑으로 고정 */
function AppRoot() {
  const appSettings = useAppSettings();
  return (
    <ThemeProvider mode={appSettings.settings.themeMode}>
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

  // 토스페이스 이모지 서체 — 불러온 뒤에 화면을 그린다 (실패하면 시스템 이모지)
  const [emojiFontLoaded, emojiFontError] = useFonts(EMOJI_FONT_MAP);
  setEmojiFontAvailable(emojiFontLoaded);
  const fontsReady = emojiFontLoaded || emojiFontError != null;

  const store = useRoutineStore({
    hapticsEnabled: appSettings.settings.haptics,
    todayDateKey,
    healthSync: appSettings.settings.healthSync,
  });

  // v1.2.21 의 루틴별 '체크할 때 건강 앱에 물 기록' → 설정 › 건강 앱 연동 › 물 (한 번만, 둘 다 읽은 뒤)
  const { update: updateAppSettings, isReady: appSettingsReady } = appSettings;
  useEffect(() => {
    if (!store.isReady || !appSettingsReady) return;
    let cancelled = false;
    void takeLegacyHealthWriteIds().then((ids) => {
      if (cancelled || ids.length === 0) return;
      updateAppSettings((previous) => ({
        healthSync: mergeLegacyHealthWrite(previous.healthSync, ids),
      }));
    });
    return () => {
      cancelled = true;
    };
  }, [store.isReady, appSettingsReady, updateAppSettings]);
  const widget = useWidgetSettings();
  const appReady = store.isReady && fontsReady;

  /** 탭바가 보여 주는 탭 (누르는 즉시 바뀜) */
  const [barTab, setBarTab] = useState<TabKey>('today');
  /** 화면에 보이는 탭 — 탭바 애니메이션이 먼저 시작하도록 한 박자 늦게(startTransition) 바뀐다 */
  const [tab, setTab] = useState<TabKey>('today');
  /** 한 번이라도 연 탭 — 처음 열 때만 화면을 만든다 */
  const [visited, setVisited] = useState<Record<TabKey, boolean>>({
    today: true,
    stats: false,
    widget: false,
    settings: false,
  });
  const [isSheetVisible, setSheetVisible] = useState(false);
  /** 루틴 화면이 보고 있는 날짜 — 과거를 볼 수 있고, 오늘을 넘어가지는 않는다 */
  const [selectedDateKey, setSelectedDateKey] = useState(todayDateKey);
  const [isDatePickerVisible, setDatePickerVisible] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState<Routine | null>(null);
  /** 저장할 때 고칠 루틴 id (null이면 새 루틴) — 시트를 열 때 확정된다 */
  const editingIdRef = useRef<string | null>(null);
  /** 시트를 열 때마다 올린다 — AddRoutineSheet를 새로 마운트하는 key */
  const [sheetSession, setSheetSession] = useState(0);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);

  /** 탭바와 그 위의 + 버튼에 가리지 않도록 주는 아래 여백 */
  const bottomPadding = useMemo(() => floatingBottomPadding(insets.bottom), [insets.bottom]);

  // 루틴/설정이 바뀌면 위젯 스냅샷을 다시 만든다. (연속 변경은 180ms로 묶는다)
  useEffect(() => {
    // 앱 설정(건강 앱 연동)을 읽기 전에는 위젯 체크를 합치지 않는다 — 합칠 때 건강 앱에도 기록하므로
    if (!store.state || !widget.isReady || !appSettingsReady) return;
    // '이하' 목표 루틴의 달성은 횟수로 계산된 로그를 써야 위젯에도 맞게 보인다
    const persisted = { ...store.state, completions: store.completions };
    const applyToggles = store.applyWidgetToggles;
    const timer = setTimeout(async () => {
      // 위젯에서 누른 체크가 아직 앱에 안 들어왔다면 먼저 합친다.
      // 합치면 상태가 바뀌어 이 효과가 다시 돌고, 그때 체크가 담긴 스냅샷을 보낸다.
      // (먼저 보내면 위젯에 찍혀 있던 체크가 잠깐 풀려 보인다)
      const pending = await drainWidgetToggles().catch(() => []);
      // 실제로 바뀐 게 없으면(지운 루틴의 체크 등) 효과가 다시 돌지 않으므로 그대로 이어서 보낸다
      if (pending.length > 0 && applyToggles(pending)) return;
      // 앱의 테마·포인트 컬러도 함께 실어 안드로이드 위젯이 같은 색으로 그려지게 한다.
      const snapshot = buildWidgetSnapshot(
        persisted,
        widget.settings,
        new Date(),
        {
          theme: isDark ? 'dark' : 'light',
          accentColor: colors.tint,
          themeMode: appSettings.settings.themeMode,
          accentLight: POINT_COLOR.light,
          accentDark: POINT_COLOR.dark,
        },
        { allPeriods: Platform.OS === 'ios' },
      );
      // 안드로이드 홈 화면 위젯에 스냅샷을 넘긴다 (위젯이 없는 빌드에서는 no-op).
      pushWidgetSnapshot(snapshot)
        .then(() => setSyncedAt(clockLabel(new Date())))
        .catch(() => {
          // 파일 쓰기 실패는 앱 동작에 영향을 주지 않는다.
        });
    }, 180);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    todayDateKey,
    store.state,
    widget.isReady,
    appSettingsReady,
    widget.settings,
    isDark,
    colors.tint,
    appSettings.settings.themeMode,
  ]);

  /**
   * 안드로이드 홈 화면 위젯에서 누른 체크를 앱 기록에 합친다.
   * 앱을 처음 열 때와, 다른 화면에 있다가 앱으로 돌아올 때마다 확인한다.
   */
  const { isReady: storeReady, applyWidgetToggles } = store;
  useEffect(() => {
    if (!storeReady || !appSettingsReady) return;
    let cancelled = false;

    const sync = () => {
      drainWidgetToggles()
        .then((toggles) => {
          if (cancelled || toggles.length === 0) return;
          applyWidgetToggles(toggles);
        })
        .catch(() => {
          // 위젯 체크를 못 읽어도 앱은 그대로 쓸 수 있다.
        });
    };

    sync();
    resumeLiveActivity();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next !== 'active') return;
      sync();
      // 실시간 현황(잠금화면·워치)은 8시간이면 꺼진다 — 앱을 열 때 고른 루틴을 다시 띄운다
      resumeLiveActivity();
    });
    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, [storeReady, appSettingsReady, applyWidgetToggles]);

  /**
   * 건강 앱 연동 (iOS) — 연동한 루틴이 있으면 앱을 열 때·돌아올 때 오늘 합계를 읽어
   * 목표를 넘긴 루틴을 자동으로 완료한다.
   */
  const { applyHealthTotals } = store;
  const hasHealthRoutine = store.routines.some((routine) => routine.health);
  useEffect(() => {
    // 권한이 빠진 빌드(AltStore 무료 서명 등)에서는 읽지 않는다
    if (!storeReady || !hasHealthRoutine || !isHealthUsable()) return;
    let cancelled = false;
    const sync = async () => {
      await requestHealthAccess();
      // 자정이 지난 뒤 돌아왔을 때 옛 날짜에 적용하지 않도록 부르는 순간의 오늘을 쓴다
      const dateKey = todayKey();
      const totals = await readHealthTotals(dateKey);
      if (!cancelled) applyHealthTotals(dateKey, totals);
    };
    sync();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') sync();
    });
    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, [storeReady, hasHealthRoutine, todayDateKey, applyHealthTotals]);

  /** 자정이 지나 '오늘'이 바뀌면, 오늘을 보고 있던 화면도 같이 넘어간다 */
  const previousTodayRef = useRef(todayDateKey);
  useEffect(() => {
    const previous = previousTodayRef.current;
    previousTodayRef.current = todayDateKey;
    setSelectedDateKey((current) => {
      if (current > todayDateKey) return todayDateKey; // 미래는 없다
      if (current === previous) return todayDateKey; // 오늘을 보고 있었으면 새 오늘로
      return current;
    });
  }, [todayDateKey]);

  const openCreateSheet = useCallback(() => {
    setEditingRoutine(null);
    editingIdRef.current = null;
    setSheetSession((session) => session + 1);
    setSheetVisible(true);
  }, []);

  /** 방금 지운 루틴 — 몇 초 동안 '실행 취소' 띠를 띄운다 */
  const [undo, setUndo] = useState<{ message: string; removed: RemovedRoutines } | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const deleteWithUndo = useCallback(
    (routineIds: string[]) => {
      const removed = store.deleteRoutines(routineIds);
      if (!removed || removed.routines.length === 0) return;
      const message =
        removed.routines.length === 1
          ? `'${removed.routines[0].title}' 삭제됨`
          : `루틴 ${removed.routines.length}개 삭제됨`;
      setUndo({ message, removed });
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      undoTimerRef.current = setTimeout(() => setUndo(null), 5000);
    },
    [store],
  );
  const handleUndo = useCallback(() => {
    if (!undo) return;
    store.restoreRoutines(undo.removed);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setUndo(null);
  }, [store, undo]);
  const addSuggested = useCallback(
    (drafts: RoutineDraft[]) => {
      // 같은 이름은 다시 넣지 않는다 (버튼을 두 번 눌러도 한 번만)
      const existing = new Set((store.state?.routines ?? []).map((routine) => routine.title));
      for (const draft of drafts) {
        if (existing.has(draft.title)) continue;
        existing.add(draft.title);
        store.addRoutine(draft);
      }
    },
    [store],
  );
  const restoreBackup = useCallback(
    (next: Parameters<typeof store.replaceState>[0]) => {
      // 복원 전에 지운 루틴의 '실행 취소'가 복원된 데이터에 섞이지 않게 닫는다
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      setUndo(null);
      store.replaceState(next);
      // 위젯 선택은 예전 루틴 id 를 가리키므로 전체 선택으로 돌린다
      widget.selectAll();
    },
    [store, widget],
  );

  const openEditSheet = useCallback((routine: Routine) => {
    setEditingRoutine(routine);
    // 저장 시 어느 루틴을 고칠지 — 화면 상태(클로저)와 무관하게 여기서 확정해 둔다.
    editingIdRef.current = routine.id;
    setSheetSession((session) => session + 1);
    setSheetVisible(true);
  }, []);

  /** 달성률 칸 진하기 — 하루 목표를 넘긴 만큼 진해진다 */
  const doneIntensity = useMemo<DoneIntensityFn>(() => {
    const byId = new Map(store.routines.map((routine) => [routine.id, routine]));
    const counts = store.counts;
    return (routineId, dateKey) => {
      const routine = byId.get(routineId);
      if (!routine) return 1;
      return computeIntensity(routine, counts[`${dateKey}#${routineId}`] ?? 0);
    };
  }, [store.routines, store.counts]);

  /** 달성률 칸 실패 표시 — 하루 목표를 못 지킨 날 */
  const targetFailed = useMemo<TargetFailedFn>(() => {
    const byId = new Map(store.routines.map((routine) => [routine.id, routine]));
    const counts = store.counts;
    return (routineId, dateKey) => {
      const routine = byId.get(routineId);
      if (!routine) return false;
      return isTargetFailed(routine, counts[`${dateKey}#${routineId}`] ?? 0, dateKey, todayDateKey);
    };
  }, [store.routines, store.counts, todayDateKey]);

  /** 길게 눌러 연 기록 시트 (메모·수치) */
  const [record, setRecord] = useState<{ routine: Routine; dateKey: string } | null>(null);
  const openRecord = useCallback((routine: Routine, dateKey: string) => {
    setRecord({ routine, dateKey });
  }, []);

  // 알림 — 루틴·체크가 바뀌면 다시 건다 (연속 체크는 1.5초로 묶는다)
  useEffect(() => {
    if (!store.state) return;
    const persisted = store.state;
    const timer = setTimeout(() => {
      rescheduleReminders(persisted).catch(() => undefined);
    }, 1500);
    return () => clearTimeout(timer);
  }, [store.state, todayDateKey]);

  const closeSheet = useCallback(() => {
    setSheetVisible(false);
  }, []);

  const { updateRoutine, addRoutine } = store;

  /** 시트의 단일 저장 버튼 → 수정 중이면 업데이트, 아니면 추가 */
  const handleSave = useCallback(
    (draft: RoutineDraft) => {
      const editingId = editingIdRef.current;
      if (editingId) {
        updateRoutine(editingId, draft);
        return;
      }
      addRoutine(draft);
    },
    [addRoutine, updateRoutine],
  );

  /** 체크 — 진동은 스토어가 설정(햅틱)에 따라 한 번만 낸다 */
  const handleToggle = useCallback(
    (routineId: string, dateKey: string = todayDateKey) => {
      store.toggleCompletion(routineId, dateKey);
    },
    [store.toggleCompletion, todayDateKey],
  );

  /** 스와이프·달력으로 날짜를 옮긴다 — 오늘을 넘어 미래로는 가지 않는다 */
  const shiftDate = useCallback(
    (days: number) => {
      setSelectedDateKey((current) => {
        const next = toDateKey(addDays(fromDateKey(current), days));
        return next > todayDateKey ? todayDateKey : next;
      });
    },
    [todayDateKey],
  );

  const jumpToToday = useCallback(() => {
    setSelectedDateKey(todayDateKey);
  }, [todayDateKey]);

  /** 하단 탭 — '루틴' 탭을 누르면 언제나 오늘로 돌아온다 (이미 그 탭이어도) */
  const handleTabChange = useCallback(
    (next: TabKey) => {
      setBarTab(next);
      startTransition(() => {
        if (next === 'today') setSelectedDateKey(todayDateKey);
        setVisited((current) => (current[next] ? current : { ...current, [next]: true }));
        setTab(next);
      });
    },
    [todayDateKey],
  );

  const toggleWidgetRoutine = useCallback(
    (routineId: string) => {
      widget.toggleRoutine(
        routineId,
        store.routines.map((routine) => routine.id),
      );
    },
    [store.routines, widget.toggleRoutine],
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {appReady ? (
        <View style={[styles.body, { paddingTop: insets.top }]}>
          {/* 한 번 연 탭은 살려 두고 숨기기만 한다 — 탭을 옮길 때 화면을 새로 만들지 않는다 */}
          <TabPane active={tab === 'today'} visited={visited.today}>
            <RoutineScreen
              routines={store.routines}
              completions={store.completions}
              entries={store.entries}
              counts={store.counts}
              dateKey={selectedDateKey}
              todayDateKey={todayDateKey}
              bottomPadding={bottomPadding}
              onToggle={handleToggle}
              onEdit={openEditSheet}
              onOpenRecord={openRecord}
              onReorder={store.reorderRoutines}
              onOpenDatePicker={() => setDatePickerVisible(true)}
              onJumpToToday={jumpToToday}
              onShiftDate={shiftDate}
              onDeleteRoutines={deleteWithUndo}
              onAddSuggested={addSuggested}
              layout={appSettings.settings.routineLayout}
            />
          </TabPane>
          <TabPane active={tab === 'stats'} visited={visited.stats}>
            <DoneIntensityContext.Provider value={doneIntensity}>
              <TargetFailedContext.Provider value={targetFailed}>
                <StatsScreen
                  routines={store.routines}
                  completions={store.completions}
                  counts={store.counts}
                  todayDateKey={todayDateKey}
                  bottomPadding={bottomPadding}
                  onEdit={openEditSheet}
                />
              </TargetFailedContext.Provider>
            </DoneIntensityContext.Provider>
          </TabPane>
          <TabPane active={tab === 'widget'} visited={visited.widget}>
            <WidgetScreen
              routines={store.routines}
              completions={store.completions}
              counts={store.counts}
              todayDateKey={todayDateKey}
              bottomPadding={bottomPadding}
              settings={widget.settings}
              syncedAt={syncedAt}
              onUpdateSettings={widget.update}
              onToggleRoutine={toggleWidgetRoutine}
              onSelectAllRoutines={widget.selectAll}
              onToggleCompletion={handleToggle}
            />
          </TabPane>
          <TabPane active={tab === 'settings'} visited={visited.settings}>
            <SettingsScreen
              settings={appSettings.settings}
              bottomPadding={bottomPadding}
              onUpdate={appSettings.update}
              routines={store.routines}
              onSetRoutineAmount={store.setRoutineAmount}
              onFillTestRoutines={store.fillTestRoutines}
              backupState={store.state}
              onRestoreBackup={restoreBackup}
            />
          </TabPane>
        </View>
      ) : (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.tint} />
        </View>
      )}

      <TabBar
        active={barTab}
        bottomInset={insets.bottom}
        onChange={handleTabChange}
        showAdd={barTab === 'today'}
        onAdd={openCreateSheet}
      />

      <DatePickerSheet
        visible={isDatePickerVisible}
        selectedDateKey={selectedDateKey}
        todayDateKey={todayDateKey}
        onSelect={(dateKey) => {
          setSelectedDateKey(dateKey);
          setDatePickerVisible(false);
        }}
        onClose={() => setDatePickerVisible(false)}
      />

      <AddRoutineSheet
        key={sheetSession}
        visible={isSheetVisible}
        editing={editingRoutine}
        routines={store.routines}
        healthSync={appSettings.settings.healthSync}
        haptics={appSettings.settings.haptics}
        onClose={closeSheet}
        onSave={handleSave}
        onDelete={(routineId) => deleteWithUndo([routineId])}
      />

      {record ? (
        <RecordSheet
          key={`${record.routine.id}-${record.dateKey}`}
          routine={record.routine}
          dateKey={record.dateKey}
          entry={store.entries[`${record.dateKey}#${record.routine.id}`]}
          count={store.counts[`${record.dateKey}#${record.routine.id}`] ?? 0}
          onSaveCount={(count) => store.setCount(record.routine.id, record.dateKey, count)}
          onSave={(entry) => store.setEntry(record.routine.id, record.dateKey, entry)}
          onEditRoutine={() => {
            const routine = record.routine;
            setRecord(null);
            // iOS 는 닫히는 중인 모달 위에 새 모달을 못 띄운다 — 닫힘이 끝난 뒤 연다
            setTimeout(() => openEditSheet(routine), 350);
          }}
          onClose={() => setRecord(null)}
        />
      ) : null}

      <UndoToast
        message={undo?.message ?? null}
        bottom={tabBarBottom(insets.bottom) + TAB_BAR_HEIGHT + 12}
        onUndo={handleUndo}
      />
    </View>
  );
}

/**
 * 탭 한 장. 처음 열 때 만들고, 다른 탭으로 가면 숨기기만 한다(display: none).
 * 숨어 있는 동안에는 마지막으로 그린 화면을 그대로 돌려줘 React 가 다시 그리지 않는다
 * (루틴을 체크해도 숨은 달성률 화면이 매번 다시 집계되지 않게). 다시 보일 때 한 번 따라잡는다.
 */
function TabPane({
  active,
  visited,
  children,
}: {
  active: boolean;
  visited: boolean;
  children: ReactNode;
}) {
  const last = useRef<ReactNode>(null);
  if (active || last.current === null) last.current = children;
  if (!visited) return null;
  return (
    <View style={active ? styles.pane : styles.hiddenPane} pointerEvents={active ? 'auto' : 'none'}>
      {last.current}
    </View>
  );
}

const styles = StyleSheet.create({
  pane: {
    flex: 1,
  },
  hiddenPane: {
    display: 'none',
  },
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

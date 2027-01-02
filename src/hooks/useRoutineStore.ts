import { normalizeRestDays } from '../utils/targets';
import { normalizeHealthLink } from '../storage/health';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { createRoutineId, createTestRoutines } from '../constants/routines';
import type {
  CompletionLog,
  CountLog,
  EntryLog,
  PersistedState,
  Routine,
  RoutineEntry,
} from '../models/types';
import type { WidgetToggle } from '../storage/androidWidget';
import { loadState, saveState } from '../storage/routineStorage';
import { addDays, fromDateKey, toDateKey, todayKey } from '../utils/date';
import { hasTarget, isTargetMet, resolveCompletions } from '../utils/targets';
import type { HealthLink, HealthMetric, TargetMode } from '../models/types';
import { queueHealthWrites } from '../storage/healthWrite';
import { planHealthWrites } from '../utils/healthSamples';
import {
  DEFAULT_HEALTH_SYNC,
  hasHealthSync,
  normalizeAmountFields,
  type HealthSyncSettings,
} from '../utils/healthSync';
import { completionKey, getRoutineWeekProgress, getWeekDays } from '../utils/week';

/** 루틴 추가/수정 시 화면에서 받아오는 값 */
export interface RoutineDraft {
  title: string;
  emoji: string;
  weeklyGoal: number;
  /** 알림 시각 `HH:MM` — null 이면 알림 끔 (생략하면 그대로 둔다) */
  reminderTime?: string | null;
  /** 단위 — 빈 문자열이면 지운다 (생략하면 그대로 둔다) */
  unit?: string;
  /** 한 번에 양 — null 이면 지운다 (생략하면 그대로 둔다) */
  amountPerAction?: number | null;
  /** 하루 목표 횟수 — null 이면 끔 (생략하면 그대로 둔다) */
  dailyTarget?: number | null;
  targetMode?: TargetMode;
  /** 쉬는 요일 (0=일~6=토) — 빈 배열이면 지운다 (생략하면 그대로 둔다) */
  restDays?: number[];
  /** 건강 앱 연동 — null 이면 끈다 (생략하면 그대로 둔다) */
  health?: HealthLink | null;
}

/** 초안의 선택 필드(알림·단위)를 루틴에 반영한다 */
function applyOptional(routine: Routine, draft: RoutineDraft): Routine {
  const next = { ...routine };
  if (draft.reminderTime !== undefined) {
    if (draft.reminderTime) next.reminderTime = draft.reminderTime;
    else delete next.reminderTime;
  }
  if (draft.unit !== undefined || draft.amountPerAction !== undefined) {
    const fields = normalizeAmountFields({
      unit: draft.unit ?? next.unit,
      amountPerAction:
        draft.amountPerAction === undefined ? next.amountPerAction : draft.amountPerAction,
    });
    delete next.unit;
    delete next.amountPerAction;
    if (fields.unit) next.unit = fields.unit;
    // 단위 없는 양은 뜻이 없다
    if (fields.unit && fields.amountPerAction !== undefined)
      next.amountPerAction = fields.amountPerAction;
  }
  if (draft.dailyTarget !== undefined) {
    if (draft.dailyTarget && draft.dailyTarget >= 1) {
      next.dailyTarget = Math.max(1, Math.min(20, Math.round(draft.dailyTarget)));
      next.targetMode = draft.targetMode === 'atMost' ? 'atMost' : 'atLeast';
    } else {
      delete next.dailyTarget;
      delete next.targetMode;
    }
  }
  if (draft.health !== undefined) {
    const health = normalizeHealthLink(draft.health);
    if (health) next.health = health;
    else delete next.health;
  }
  if (draft.restDays !== undefined) {
    const restDays = normalizeRestDays(draft.restDays);
    if (restDays) next.restDays = restDays;
    else delete next.restDays;
  }
  return next;
}

/** 키 끝의 루틴 id 가 지울 목록에 있는 항목만 골라낸다 */
function splitByRoutine<T>(log: Record<string, T>, ids: Set<string>) {
  const kept: Record<string, T> = {};
  const removed: Record<string, T> = {};
  for (const [key, value] of Object.entries(log)) {
    const hash = key.lastIndexOf('#');
    if (hash >= 0 && ids.has(key.slice(hash + 1))) removed[key] = value;
    else kept[key] = value;
  }
  return { kept, removed };
}

/** 상태를 아직 불러오기 전에 돌려줄 빈 값 (매 렌더마다 새 배열을 만들지 않도록 고정) */
/** 지운 루틴과 그 기록 — 실행 취소용 */
export interface RemovedRoutines {
  routines: Routine[];
  completions: CompletionLog;
  entries?: EntryLog;
  counts?: CountLog;
  healthApplied?: CompletionLog;
}

/** 저장을 묶는 시간 — 연속 체크마다 전체 JSON 을 쓰지 않게 한다 */
const SAVE_DEBOUNCE_MS = 300;

const NO_COUNTS: CountLog = {};
const NO_ROUTINES: Routine[] = [];
const NO_COMPLETIONS: CompletionLog = {};
const NO_ENTRIES: EntryLog = {};

function clampGoal(goal: number): number {
  return Math.max(1, Math.min(7, Math.round(goal)));
}

/** 루틴 스토어 옵션 */
export interface RoutineStoreOptions {
  /** 설정 › 햅틱 진동. false 면 스토어의 모든 진동을 끈다. */
  hapticsEnabled: boolean;
  /** 오늘 (`YYYY-MM-DD`) — '이하' 목표 루틴의 달성 계산에 쓴다 */
  todayDateKey?: string;
  /** 설정 › 건강 앱 연동 — 체크할 때 건강 앱에 기록할 루틴 */
  healthSync?: HealthSyncSettings;
}

/**
 * 루틴 상태 + AsyncStorage 저장을 한 곳에서 관리하는 훅.
 * 화면은 이 훅이 주는 값과 액션만 쓰고, 저장 시점은 신경 쓰지 않는다.
 */
export function useRoutineStore({
  hapticsEnabled,
  todayDateKey,
  healthSync = DEFAULT_HEALTH_SYNC,
}: RoutineStoreOptions) {
  const [state, setState] = useState<PersistedState | null>(null);
  const stateRef = useRef<PersistedState | null>(null);
  const loadedRef = useRef<PersistedState | null>(null);

  // 설정이 바뀌어도 액션(useCallback)을 다시 만들지 않도록 ref 로 읽는다.
  const hapticsRef = useRef(hapticsEnabled);
  hapticsRef.current = hapticsEnabled;
  const healthSyncRef = useRef(healthSync);
  healthSyncRef.current = healthSync;

  /**
   * 진동은 이 함수 한 곳에서만 낸다 — 설정이 꺼져 있으면 아무것도 하지 않는다.
   * 실패해도(시뮬레이터·웹) 앱 동작에 영향을 주지 않는다.
   */
  const haptic = useCallback((task: () => Promise<void>) => {
    if (!hapticsRef.current) return;
    task().catch(() => {
      /* 햅틱 미지원 환경은 무시 */
    });
  }, []);

  // 초기 1회: 저장된 상태 불러오기
  useEffect(() => {
    let cancelled = false;
    loadState().then((loaded) => {
      if (cancelled) return;
      stateRef.current = loaded;
      loadedRef.current = loaded;
      setState(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /**
   * 저장 — 상태가 바뀌면 300ms 묶어서 마지막 상태 하나만 쓴다 (연속 체크 때 쓰기 폭주 방지).
   * 쓰기는 한 줄로 세워 순서가 뒤바뀌지 않게 하고, 앱이 백그라운드로 가면 바로 쓴다.
   */
  const pendingSaveRef = useRef<PersistedState | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveChainRef = useRef<Promise<void>>(Promise.resolve());
  const flushSave = useCallback(() => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const next = pendingSaveRef.current;
    if (!next) return;
    pendingSaveRef.current = null;
    saveChainRef.current = saveChainRef.current
      .then(() => saveState(next))
      .catch((error: unknown) => {
        console.warn('[storage] 저장에 실패했습니다.', error);
      });
  }, []);

  // 상태가 바뀔 때마다 저장 예약 — 방금 읽어 온 상태는 다시 쓰지 않는다.
  // (읽기가 실패해 빈 상태가 왔을 때, 사용자가 아무것도 안 했는데 원본을 덮어쓰지 않도록)
  useEffect(() => {
    if (!state || state === loadedRef.current) return;
    pendingSaveRef.current = state;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(flushSave, SAVE_DEBOUNCE_MS);
  }, [state, flushSave]);

  // 백그라운드로 가거나(앱 전환·잠금) 화면이 사라질 때는 기다리지 않고 바로 쓴다
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next !== 'active') flushSave();
    });
    return () => {
      subscription.remove();
      flushSave();
    };
  }, [flushSave]);

  /** 상태를 바꾸고 즉시 저장 대상으로 만든다. */
  const commit = useCallback((next: PersistedState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  /**
   * 체크·횟수가 바뀐 뒤 — 설정 › 건강 앱 연동에 연결된 루틴이면 건강 앱에 쓰거나 지운다.
   * 오늘 것만 본다 (지난 날짜를 고칠 때는 건강 앱을 건드리지 않는다).
   * 기다리지 않는다: 실패해도 체크는 그대로다.
   */
  const syncHealthWrites = (prev: PersistedState, next: PersistedState) => {
    const sync = healthSyncRef.current;
    if (!hasHealthSync(sync)) return;
    queueHealthWrites(planHealthWrites(prev, next, todayKey(), sync));
  };

  /** 오늘(또는 지정한 날)의 루틴 완료를 켜고 끈다. */
  const toggleCompletion = useCallback(
    (routineId: string, dateKey: string = todayKey()) => {
      const prev = stateRef.current;
      if (!prev) return;

      const key = completionKey(dateKey, routineId);
      const target = prev.routines.find((item) => item.id === routineId);
      if (target && hasTarget(target)) {
        // 목표 횟수가 있는 루틴은 누를 때마다 +1
        const before = prev.counts?.[key] ?? 0;
        applyCountRef.current(prev, target, dateKey, Math.min(99, before + 1));
        return;
      }
      const wasCompleted = prev.completions[key] !== undefined;
      const completions = { ...prev.completions };
      if (wasCompleted) {
        delete completions[key];
      } else {
        completions[key] = Date.now();
      }

      const next = { ...prev, completions, updatedAt: Date.now() };
      commit(next);
      syncHealthWrites(prev, next);

      if (wasCompleted) {
        haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
        return;
      }

      haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));

      // 이번 체크로 주간 목표를 채웠다면 성공 햅틱을 한 번 더 준다.
      const routine = prev.routines.find((item) => item.id === routineId);
      if (routine) {
        const progress = getRoutineWeekProgress(
          routine,
          completions,
          getWeekDays(fromDateKey(dateKey)),
        );
        if (progress.isGoalReached) {
          haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
        }
      }
    },
    [commit, haptic],
  );

  /** 목표 횟수 루틴의 그날 횟수를 정하고, '이상' 루틴은 달성 여부를 완료 로그에 맞춘다 */
  const applyCount = (prev: PersistedState, routine: Routine, dateKey: string, count: number) => {
    const key = completionKey(dateKey, routine.id);
    const before = prev.counts?.[key] ?? 0;
    if (count === before) return;
    const counts = { ...prev.counts };
    if (count > 0) counts[key] = count;
    else delete counts[key];

    let completions = prev.completions;
    if (routine.targetMode !== 'atMost') {
      const met = isTargetMet(routine, count);
      const had = completions[key] !== undefined;
      if (met !== had) {
        completions = { ...completions };
        if (met) completions[key] = Date.now();
        else delete completions[key];
      }
    }
    const next = { ...prev, counts, completions, updatedAt: Date.now() };
    commit(next);
    syncHealthWrites(prev, next);

    const wasMet = isTargetMet(routine, before);
    const nowMet = isTargetMet(routine, count);
    if (!wasMet && nowMet) {
      haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
    } else if (wasMet && !nowMet && count > before) {
      // '이하' 목표를 넘긴 순간
      haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
    } else {
      haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
    }
  };
  const applyCountRef = useRef(applyCount);
  applyCountRef.current = applyCount;

  /** 기록 시트의 −/+ — 그날 횟수를 직접 정한다 */
  const setCount = useCallback((routineId: string, dateKey: string, count: number) => {
    const prev = stateRef.current;
    if (!prev) return;
    const routine = prev.routines.find((item) => item.id === routineId);
    if (!routine || !hasTarget(routine)) return;
    applyCountRef.current(prev, routine, dateKey, Math.max(0, Math.min(99, Math.round(count))));
  }, []);

  const addRoutine = useCallback(
    (draft: RoutineDraft) => {
      const prev = stateRef.current;
      if (!prev) return;
      const title = draft.title.trim();
      if (!title) return;

      const sortOrder = prev.routines.reduce(
        (max, routine) => Math.max(max, routine.sortOrder),
        -1,
      );
      const routine: Routine = applyOptional(
        {
          id: createRoutineId(),
          title,
          emoji: draft.emoji,
          weeklyGoal: clampGoal(draft.weeklyGoal),
          createdAt: Date.now(),
          sortOrder: sortOrder + 1,
        },
        draft,
      );

      commit({
        ...prev,
        routines: [...prev.routines, routine],
        updatedAt: Date.now(),
      });
      haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
    },
    [commit, haptic],
  );

  const updateRoutine = useCallback(
    (routineId: string, draft: RoutineDraft) => {
      const prev = stateRef.current;
      if (!prev) return;
      const title = draft.title.trim();
      if (!title) return;

      commit({
        ...prev,
        routines: prev.routines.map((routine) =>
          routine.id === routineId
            ? applyOptional(
                {
                  ...routine,
                  title,
                  emoji: draft.emoji,
                  weeklyGoal: clampGoal(draft.weeklyGoal),
                },
                draft,
              )
            : routine,
        ),
        updatedAt: Date.now(),
      });
      haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
    },
    [commit, haptic],
  );

  /** 루틴의 '한 번에' 양과 단위만 바꾼다 (설정 › 건강 앱 연동에서 양을 정할 때) */
  const setRoutineAmount = useCallback(
    (routineId: string, amountPerAction: number, unit: string) => {
      const prev = stateRef.current;
      if (!prev) return;
      commit({
        ...prev,
        routines: prev.routines.map((routine) =>
          routine.id === routineId
            ? applyOptional(routine, {
                title: routine.title,
                emoji: routine.emoji,
                weeklyGoal: routine.weeklyGoal,
                unit,
                amountPerAction,
              })
            : routine,
        ),
        updatedAt: Date.now(),
      });
    },
    [commit],
  );

  /** 루틴과 그 루틴의 완료·메모 기록을 함께 지운다. */
  const deleteRoutine = useCallback(
    (routineId: string) => {
      const prev = stateRef.current;
      if (!prev) return;

      const ids = new Set([routineId]);
      const completions = splitByRoutine(prev.completions, ids).kept;
      const entries = splitByRoutine(prev.entries ?? {}, ids).kept;
      const counts = splitByRoutine(prev.counts ?? {}, ids).kept;
      const healthApplied = splitByRoutine(prev.healthApplied ?? {}, ids).kept;

      commit({
        ...prev,
        routines: prev.routines.filter((routine) => routine.id !== routineId),
        completions,
        entries,
        counts,
        healthApplied,
        updatedAt: Date.now(),
      });
      haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
    },
    [commit, haptic],
  );

  /**
   * 여러 루틴과 그 완료 기록을 한 번에 지운다 (편집 모드의 일괄 삭제).
   * 지운 것을 돌려줘 '실행 취소'로 그대로 되살릴 수 있다.
   */
  const deleteRoutines = useCallback(
    (routineIds: string[]): RemovedRoutines | null => {
      const prev = stateRef.current;
      if (!prev || routineIds.length === 0) return null;
      const ids = new Set(routineIds);
      const splitCompletions = splitByRoutine(prev.completions, ids);
      const splitEntries = splitByRoutine(prev.entries ?? {}, ids);
      const splitCounts = splitByRoutine(prev.counts ?? {}, ids);
      const splitHealth = splitByRoutine(prev.healthApplied ?? {}, ids);
      const removed: RemovedRoutines = {
        routines: prev.routines.filter((routine) => ids.has(routine.id)),
        completions: splitCompletions.removed,
        entries: splitEntries.removed,
        counts: splitCounts.removed,
        healthApplied: splitHealth.removed,
      };
      commit({
        ...prev,
        routines: prev.routines.filter((routine) => !ids.has(routine.id)),
        completions: splitCompletions.kept,
        entries: splitEntries.kept,
        counts: splitCounts.kept,
        healthApplied: splitHealth.kept,
        updatedAt: Date.now(),
      });
      haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
      return removed;
    },
    [commit, haptic],
  );

  /** 실행 취소 — 지운 루틴을 원래 순서 자리로, 기록과 함께 되살린다 */
  const restoreRoutines = useCallback(
    (removed: RemovedRoutines) => {
      const prev = stateRef.current;
      if (!prev) return;
      const existing = new Set(prev.routines.map((routine) => routine.id));
      const back = removed.routines.filter((routine) => !existing.has(routine.id));
      if (back.length === 0) return;
      const routines = [...prev.routines, ...back]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((routine, index) => ({ ...routine, sortOrder: index }));
      commit({
        ...prev,
        routines,
        completions: { ...prev.completions, ...removed.completions },
        entries: { ...prev.entries, ...removed.entries },
        counts: { ...prev.counts, ...removed.counts },
        healthApplied: { ...prev.healthApplied, ...removed.healthApplied },
        updatedAt: Date.now(),
      });
    },
    [commit],
  );

  /** 백업에서 불러온 상태로 통째로 바꾼다 */
  const replaceState = useCallback(
    (next: PersistedState) => {
      commit({ ...next, updatedAt: Date.now() });
      haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
    },
    [commit, haptic],
  );

  /**
   * 루틴 순서를 바꾼다 — 넘긴 id 순서대로 `sortOrder` 를 0,1,2… 로 다시 매기고 저장한다.
   * 목록에 없는 id 는 무시하고, 목록에서 빠진 루틴(동시에 추가된 것 등)은 맨 뒤에 붙인다.
   * 저장되면 App 의 위젯 스냅샷 효과가 자동으로 돌아 홈 화면 위젯까지 같은 순서가 된다.
   */
  const reorderRoutines = useCallback(
    (orderedIds: readonly string[]) => {
      const prev = stateRef.current;
      if (!prev) return;

      const byId = new Map(prev.routines.map((routine) => [routine.id, routine]));
      const next: Routine[] = [];
      for (const id of orderedIds) {
        const routine = byId.get(id);
        if (!routine) continue;
        byId.delete(id);
        next.push(routine);
      }
      for (const routine of byId.values()) next.push(routine);

      const changed = next.some(
        (routine, index) => routine.sortOrder !== index || prev.routines[index]?.id !== routine.id,
      );
      if (!changed) return;

      commit({
        ...prev,
        routines: next.map((routine, index) => ({ ...routine, sortOrder: index })),
        updatedAt: Date.now(),
      });
      haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
    },
    [commit, haptic],
  );

  /**
   * 설정 탭의 '테스트용 루틴 30개 채우기' — 확인 창 없이 한 번에 갈아 끼운다.
   * 루틴 id 가 모두 새로 발급되므로, 지워진 루틴의 완료 기록은 함께 정리한다
   * (남겨 두면 아무 데도 쓰이지 않는 기록이 저장소에 계속 쌓인다).
   */
  const fillTestRoutines = useCallback(() => {
    const prev = stateRef.current;
    if (!prev) return;

    const routines = createTestRoutines(new Date());
    const ids = new Set(routines.map((routine) => routine.id));
    const completions: CompletionLog = {};
    for (const [key, value] of Object.entries(prev.completions)) {
      const routineId = key.slice(key.indexOf('#') + 1);
      if (ids.has(routineId)) completions[key] = value;
    }
    const entries: EntryLog = {};
    for (const [key, value] of Object.entries(prev.entries ?? {})) {
      const routineId = key.slice(key.indexOf('#') + 1);
      if (ids.has(routineId)) entries[key] = value;
    }
    // 횟수·건강 자동 완료 기록도 지워진 루틴 것은 남기지 않는다
    const counts = splitByRoutine(prev.counts ?? {}, ids).removed;
    const healthApplied = splitByRoutine(prev.healthApplied ?? {}, ids).removed;

    commit({
      ...prev,
      routines,
      completions,
      entries,
      counts,
      healthApplied,
      updatedAt: Date.now(),
    });
    haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
  }, [commit, haptic]);

  /**
   * 위젯(안드로이드 홈 화면)에서 누른 체크를 실제 기록에 합칩니다.
   * 여러 건을 한 번에 반영하고, 실제로 바뀐 게 없으면 저장하지 않아요.
   * 상태가 바뀌었으면 true 를 돌려줍니다.
   */
  const applyWidgetToggles = useCallback(
    (toggles: readonly WidgetToggle[]): boolean => {
      const prev = stateRef.current;
      if (!prev || toggles.length === 0) return false;

      const completions = { ...prev.completions };
      const counts = { ...prev.counts };
      let changed = false;

      for (const toggle of toggles) {
        // 위젯이 만든 뒤 앱에서 지운 루틴은 건너뜁니다.
        const routine = prev.routines.find((item) => item.id === toggle.routineId);
        if (!routine) continue;
        const key = completionKey(toggle.dateKey, toggle.routineId);
        if (hasTarget(routine)) {
          // 목표 횟수 루틴은 위젯에서 한 번 누를 때마다 +1
          const count = Math.min(99, (counts[key] ?? 0) + 1);
          counts[key] = count;
          if (routine.targetMode !== 'atMost') {
            if (isTargetMet(routine, count)) completions[key] = completions[key] ?? toggle.at;
            else delete completions[key];
          }
          changed = true;
          continue;
        }
        const wasCompleted = completions[key] !== undefined;
        if (toggle.done && !wasCompleted) {
          completions[key] = toggle.at;
          changed = true;
        } else if (!toggle.done && wasCompleted) {
          delete completions[key];
          changed = true;
        }
      }

      if (!changed) return false;
      const next = { ...prev, completions, counts, updatedAt: Date.now() };
      commit(next);
      // 위젯·실시간 현황에서 누른 체크는 확장 프로그램이 건강 앱에 쓰지 못하므로,
      // 앱이 그 체크를 합치는 이 순간에 (합친 시각으로) 기록한다.
      syncHealthWrites(prev, next);
      return true;
    },
    [commit],
  );

  /**
   * 건강 앱 합계로 자동 완료 — 목표를 넘긴 연동 루틴을 그날 완료로 기록한다.
   * 완료만 켜고 끄지는 않는다. 적용한 날은 저장 상태(`healthApplied`)에 남겨
   * 앱을 다시 켜도 같은 날 두 번 켜지 않는다 — 사용자가 직접 해제한 체크를 되살리지 않도록.
   */
  const applyHealthTotals = useCallback(
    (dateKey: string, totals: Partial<Record<HealthMetric, number>>) => {
      const prev = stateRef.current;
      if (!prev) return;
      const completions = { ...prev.completions };
      const counts = { ...prev.counts };
      const applied: CompletionLog = { ...prev.healthApplied };
      let changed = false;
      let completedAny = false;
      for (const routine of prev.routines) {
        if (!routine.health) continue;
        const value = totals[routine.health.metric] ?? 0;
        if (value < routine.health.goal) continue;
        const key = completionKey(dateKey, routine.id);
        if (applied[key] !== undefined) continue;
        applied[key] = Date.now();
        changed = true;
        if (completions[key] !== undefined) continue;
        if (hasTarget(routine)) {
          if (routine.targetMode === 'atMost') continue;
          counts[key] = Math.max(counts[key] ?? 0, routine.dailyTarget ?? 1);
        }
        completions[key] = Date.now();
        completedAny = true;
      }
      if (!changed) return;
      // 일주일보다 오래된 적용 기록은 정리한다 (계속 쌓이지 않게)
      const floor = toDateKey(addDays(fromDateKey(dateKey), -7));
      for (const key of Object.keys(applied)) {
        if (key.slice(0, 10) < floor) delete applied[key];
      }
      commit({ ...prev, completions, counts, healthApplied: applied, updatedAt: Date.now() });
      if (completedAny) {
        haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
      }
    },
    [commit, haptic],
  );

  /**
   * 그날 그 루틴의 메모·수치를 남긴다. 둘 다 비우면 기록을 지운다.
   * 수치를 0보다 크게 적으면 그날 완료로도 체크한다 (기록했는데 체크가 비어 있으면 어색하다).
   */
  const setEntry = useCallback(
    (routineId: string, dateKey: string, entry: RoutineEntry) => {
      const prev = stateRef.current;
      if (!prev) return;
      const key = completionKey(dateKey, routineId);
      const entries = { ...prev.entries };
      const memo = entry.memo?.trim().slice(0, 200);
      const value =
        typeof entry.value === 'number' && Number.isFinite(entry.value) && entry.value > 0
          ? Math.round(entry.value * 10) / 10
          : undefined;
      if (!memo && value === undefined) delete entries[key];
      else entries[key] = { ...(value !== undefined && { value }), ...(memo && { memo }) };

      let completions = prev.completions;
      const routine = prev.routines.find((item) => item.id === routineId);
      // 목표 횟수 루틴은 횟수로만 달성을 정한다
      const markDone =
        value !== undefined && completions[key] === undefined && !(routine && hasTarget(routine));
      if (markDone) completions = { ...completions, [key]: Date.now() };

      const next = { ...prev, entries, completions, updatedAt: Date.now() };
      commit(next);
      syncHealthWrites(prev, next);
      haptic(() =>
        markDone
          ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
          : Haptics.selectionAsync(),
      );
    },
    [commit, haptic],
  );

  /** 화면·위젯이 읽는 달성 로그 — '이하' 목표 루틴은 횟수로 채운다 */
  const resolvedToday = todayDateKey ?? todayKey();
  const resolved = useMemo(
    () =>
      state
        ? resolveCompletions(state.routines, state.completions, state.counts, resolvedToday)
        : NO_COMPLETIONS,
    [state, resolvedToday],
  );

  return {
    isReady: state !== null,
    /** 위젯 스냅샷 등 원본 상태가 필요한 곳에 그대로 넘긴다 */
    state,
    routines: state?.routines ?? NO_ROUTINES,
    completions: resolved,
    counts: state?.counts ?? NO_COUNTS,
    setCount,
    entries: state?.entries ?? NO_ENTRIES,
    setEntry,
    toggleCompletion,
    applyWidgetToggles,
    applyHealthTotals,
    addRoutine,
    updateRoutine,
    setRoutineAmount,
    deleteRoutine,
    deleteRoutines,
    restoreRoutines,
    replaceState,
    reorderRoutines,
    fillTestRoutines,
  };
}

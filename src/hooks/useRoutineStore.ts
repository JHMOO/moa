import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';

import { createRoutineId } from '../constants/routines';
import type { CompletionLog, PersistedState, Routine } from '../models/types';
import type { WidgetToggle } from '../storage/androidWidget';
import { loadState, saveState } from '../storage/routineStorage';
import { fromDateKey, todayKey } from '../utils/date';
import {
  completionKey,
  getRoutineWeekProgress,
  getWeekDays,
} from '../utils/week';

/** 루틴 추가/수정 시 화면에서 받아오는 값 */
export interface RoutineDraft {
  title: string;
  emoji: string;
  weeklyGoal: number;
}

/** 상태를 아직 불러오기 전에 돌려줄 빈 값 (매 렌더마다 새 배열을 만들지 않도록 고정) */
const NO_ROUTINES: Routine[] = [];
const NO_COMPLETIONS: CompletionLog = {};

function clampGoal(goal: number): number {
  return Math.max(1, Math.min(7, Math.round(goal)));
}

/** 햅틱은 실패해도(시뮬레이터·웹) 앱 동작에 영향을 주지 않는다. */
function haptic(task: () => Promise<void>): void {
  task().catch(() => {
    /* 햅틱 미지원 환경은 무시 */
  });
}

/**
 * 루틴 상태 + AsyncStorage 저장을 한 곳에서 관리하는 훅.
 * 화면은 이 훅이 주는 값과 액션만 쓰고, 저장 시점은 신경 쓰지 않는다.
 */
export function useRoutineStore() {
  const [state, setState] = useState<PersistedState | null>(null);
  const stateRef = useRef<PersistedState | null>(null);

  // 초기 1회: 저장된 상태 불러오기
  useEffect(() => {
    let cancelled = false;
    loadState().then((loaded) => {
      if (cancelled) return;
      stateRef.current = loaded;
      setState(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // 상태가 바뀔 때마다 저장
  useEffect(() => {
    if (!state) return;
    saveState(state).catch((error: unknown) => {
      console.warn('[storage] 저장에 실패했습니다.', error);
    });
  }, [state]);

  /** 상태를 바꾸고 즉시 저장 대상으로 만든다. */
  const commit = useCallback((next: PersistedState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  /** 오늘(또는 지정한 날)의 루틴 완료를 켜고 끈다. */
  const toggleCompletion = useCallback(
    (routineId: string, dateKey: string = todayKey()) => {
      const prev = stateRef.current;
      if (!prev) return;

      const key = completionKey(dateKey, routineId);
      const wasCompleted = prev.completions[key] !== undefined;
      const completions = { ...prev.completions };
      if (wasCompleted) {
        delete completions[key];
      } else {
        completions[key] = Date.now();
      }

      commit({ ...prev, completions, updatedAt: Date.now() });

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
          haptic(() =>
            Haptics.notificationAsync(
              Haptics.NotificationFeedbackType.Success,
            ),
          );
        }
      }
    },
    [commit],
  );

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
      const routine: Routine = {
        id: createRoutineId(),
        title,
        emoji: draft.emoji,
        weeklyGoal: clampGoal(draft.weeklyGoal),
        createdAt: Date.now(),
        sortOrder: sortOrder + 1,
      };

      commit({
        ...prev,
        routines: [...prev.routines, routine],
        updatedAt: Date.now(),
      });
      haptic(() =>
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
      );
    },
    [commit],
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
            ? {
                ...routine,
                title,
                emoji: draft.emoji,
                weeklyGoal: clampGoal(draft.weeklyGoal),
              }
            : routine,
        ),
        updatedAt: Date.now(),
      });
      haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
    },
    [commit],
  );

  /** 루틴과 그 루틴의 완료 기록을 함께 지운다. */
  const deleteRoutine = useCallback(
    (routineId: string) => {
      const prev = stateRef.current;
      if (!prev) return;

      const suffix = `#${routineId}`;
      const completions = Object.fromEntries(
        Object.entries(prev.completions).filter(
          ([key]) => !key.endsWith(suffix),
        ),
      );

      commit({
        ...prev,
        routines: prev.routines.filter((routine) => routine.id !== routineId),
        completions,
        updatedAt: Date.now(),
      });
      haptic(() =>
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
      );
    },
    [commit],
  );

  /**
   * 위젯(안드로이드 홈 화면)에서 누른 체크를 실제 기록에 합칩니다.
   * 여러 건을 한 번에 반영하고, 실제로 바뀐 게 없으면 저장하지 않아요.
   */
  const applyWidgetToggles = useCallback(
    (toggles: readonly WidgetToggle[]) => {
      const prev = stateRef.current;
      if (!prev || toggles.length === 0) return;

      const completions = { ...prev.completions };
      let changed = false;

      for (const toggle of toggles) {
        // 위젯이 만든 뒤 앱에서 지운 루틴은 건너뜁니다.
        if (!prev.routines.some((routine) => routine.id === toggle.routineId)) {
          continue;
        }
        const key = completionKey(toggle.dateKey, toggle.routineId);
        const wasCompleted = completions[key] !== undefined;
        if (toggle.done && !wasCompleted) {
          completions[key] = toggle.at;
          changed = true;
        } else if (!toggle.done && wasCompleted) {
          delete completions[key];
          changed = true;
        }
      }

      if (!changed) return;
      commit({ ...prev, completions, updatedAt: Date.now() });
    },
    [commit],
  );

  return {
    isReady: state !== null,
    /** 위젯 스냅샷 등 원본 상태가 필요한 곳에 그대로 넘긴다 */
    state,
    routines: state?.routines ?? NO_ROUTINES,
    completions: state?.completions ?? NO_COMPLETIONS,
    toggleCompletion,
    applyWidgetToggles,
    addRoutine,
    updateRoutine,
    deleteRoutine,
  };
}

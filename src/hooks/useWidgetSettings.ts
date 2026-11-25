import { useCallback, useEffect, useRef, useState } from 'react';

import {
  DEFAULT_WIDGET_SETTINGS,
  loadWidgetSettings,
  saveWidgetSettings,
  type WidgetSettings,
} from '../storage/widgetSettings';

/**
 * 위젯 설정 상태 + 저장.
 * 값이 바뀌면 곧바로 AsyncStorage에 써서, 앱을 껐다 켜도 유지된다.
 */
export function useWidgetSettings() {
  const [settings, setSettings] = useState<WidgetSettings>(DEFAULT_WIDGET_SETTINGS);
  const [isReady, setReady] = useState(false);
  const isReadyRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    loadWidgetSettings().then((loaded) => {
      if (cancelled) return;
      isReadyRef.current = true;
      setSettings(loaded);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isReadyRef.current) return;
    saveWidgetSettings(settings).catch((error: unknown) => {
      console.warn('[widget] 설정을 저장하지 못했습니다.', error);
    });
  }, [settings]);

  const update = useCallback((patch: Partial<WidgetSettings>) => {
    setSettings((previous) => ({ ...previous, ...patch }));
  }, []);

  /** 위젯에 넣고 뺄 루틴 토글 (전부 선택되면 다시 `null` = 전체로 돌린다) */
  const toggleRoutine = useCallback(
    (routineId: string, allRoutineIds: string[]) => {
      setSettings((previous) => {
        const current =
          previous.selectedRoutineIds === null
            ? allRoutineIds
            : previous.selectedRoutineIds;
        const next = current.includes(routineId)
          ? current.filter((id) => id !== routineId)
          : [...current, routineId];
        const ordered = allRoutineIds.filter((id) => next.includes(id));
        return {
          ...previous,
          selectedRoutineIds:
            ordered.length === allRoutineIds.length ? null : ordered,
        };
      });
    },
    [],
  );

  const selectAll = useCallback(() => {
    setSettings((previous) => ({ ...previous, selectedRoutineIds: null }));
  }, []);

  return { settings, isReady, update, toggleRoutine, selectAll };
}

export type WidgetSettingsStore = ReturnType<typeof useWidgetSettings>;

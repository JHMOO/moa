import { useCallback, useEffect, useRef, useState } from 'react';

import {
  DEFAULT_APP_SETTINGS,
  loadAppSettings,
  saveAppSettings,
  type AppSettings,
} from '../storage/appSettings';

/**
 * 앱 설정 상태 + 저장.
 * 값을 바꾸면 곧바로 화면(테마·포인트 색)에 반영되고 AsyncStorage에도 쓴다.
 */
export function useAppSettings() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [isReady, setReady] = useState(false);
  const isReadyRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    loadAppSettings().then((loaded) => {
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
    saveAppSettings(settings).catch((error: unknown) => {
      console.warn('[settings] 설정을 저장하지 못했습니다.', error);
    });
  }, [settings]);

  /** 값 일부를 바꾼다 — 앞 값에 기대는 변경(건강 앱 연동 목록 등)은 함수로 넘긴다 */
  const update = useCallback(
    (patch: Partial<AppSettings> | ((previous: AppSettings) => Partial<AppSettings>)) => {
      setSettings((previous) => ({
        ...previous,
        ...(typeof patch === 'function' ? patch(previous) : patch),
      }));
    },
    [],
  );

  return { settings, isReady, update };
}

export type AppSettingsStore = ReturnType<typeof useAppSettings>;

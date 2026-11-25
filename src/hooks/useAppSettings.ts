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

  const update = useCallback((patch: Partial<AppSettings>) => {
    setSettings((previous) => ({ ...previous, ...patch }));
  }, []);

  return { settings, isReady, update };
}

export type AppSettingsStore = ReturnType<typeof useAppSettings>;

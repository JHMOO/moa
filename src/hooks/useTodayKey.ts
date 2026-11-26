import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { todayKey } from '../utils/date';

/**
 * 오늘 날짜(`YYYY-MM-DD`)를 돌려주고, 자정을 넘기면 자동으로 갱신한다.
 * 앱을 켜 둔 채 날짜가 바뀌어도 오늘/이번 주 화면이 알아서 새로 계산된다.
 */
export function useTodayKey(): string {
  const [key, setKey] = useState<string>(() => todayKey());

  useEffect(() => {
    const refresh = () => {
      const next = todayKey();
      setKey((previous) => (previous === next ? previous : next));
    };
    const timer = setInterval(refresh, 30_000);
    // 백그라운드에서는 타이머가 멈추므로, 앱으로 돌아오는 순간에도 바로 확인한다
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);

  return key;
}

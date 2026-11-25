import { useEffect, useState } from 'react';

import { todayKey } from '../utils/date';

/**
 * 오늘 날짜(`YYYY-MM-DD`)를 돌려주고, 자정을 넘기면 자동으로 갱신한다.
 * 앱을 켜 둔 채 날짜가 바뀌어도 오늘/이번 주 화면이 알아서 새로 계산된다.
 */
export function useTodayKey(): string {
  const [key, setKey] = useState<string>(() => todayKey());

  useEffect(() => {
    const timer = setInterval(() => {
      const next = todayKey();
      setKey((previous) => (previous === next ? previous : next));
    }, 30_000);
    return () => clearInterval(timer);
  }, []);

  return key;
}

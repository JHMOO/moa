import type { CompletionLog, Routine } from '../src/models/types';
import { completionKey } from '../src/utils/week';

/** 테스트용 루틴 — 기본은 매일 루틴, 2026-01-01 생성 */
export function routine(partial: Partial<Routine> = {}): Routine {
  return {
    id: 'r1',
    title: '물 마시기',
    emoji: '💧',
    weeklyGoal: 7,
    createdAt: new Date(2026, 0, 1).getTime(),
    sortOrder: 0,
    ...partial,
  };
}

/** 날짜 키 목록으로 완료 로그를 만든다 */
export function logOf(routineId: string, dateKeys: string[]): CompletionLog {
  const log: CompletionLog = {};
  for (const key of dateKeys) log[completionKey(key, routineId)] = 1;
  return log;
}

/** 로컬 시간 정오 — 날짜 경계 흔들림 없이 쓰는 기준 시각 */
export function noon(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

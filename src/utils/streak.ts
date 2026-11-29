import type { CompletionLog, Routine } from '../models/types';
import { addDays, startOfDay, startOfWeek, toDateKey } from './date';
import { isRestDay } from './targets';
import { getCurrentStreak, isCompleted } from './week';

export interface RoutineStreak {
  count: number;
  unit: '일' | '주';
}

/**
 * 루틴의 연속 기록.
 * - 매일(주 7회) 루틴: 연속 완료 일수. 오늘 아직 안 했어도 어제까지 이어졌으면 살아 있다.
 * - 주 1~6회 루틴: 주간 목표를 채운 주가 몇 주 연속인지. 쉬는 날이 있는 루틴을
 *   매일 기준으로 세면 쉬는 날마다 0이 되어 의욕이 꺾이기 때문이다.
 *   이번 주는 목표를 이미 채웠을 때만 센다 (아직 진행 중이면 지난주까지로 본다).
 */
export function getRoutineStreak(
  routine: Routine,
  log: CompletionLog,
  reference: Date,
): RoutineStreak {
  if (routine.weeklyGoal >= 7 && routine.restDays?.length) {
    // 쉬는 날은 건너뛰고 센다 — 쉬어도 연속이 끊기지 않는다
    let cursor = startOfDay(reference);
    const doneOn = (day: Date) => isCompleted(log, toDateKey(day), routine.id);
    if (!doneOn(cursor)) cursor = addDays(cursor, -1);
    let count = 0;
    for (let guard = 0; guard < 400; guard += 1) {
      if (doneOn(cursor)) count += 1;
      else if (!isRestDay(routine, toDateKey(cursor))) break;
      cursor = addDays(cursor, -1);
    }
    return { count, unit: '일' };
  }
  if (routine.weeklyGoal >= 7) {
    return { count: getCurrentStreak(log, routine.id, reference), unit: '일' };
  }

  const today = startOfDay(reference);
  const doneInWeek = (weekStart: Date, untilInclusive: Date) => {
    let count = 0;
    for (let offset = 0; offset < 7; offset += 1) {
      const day = addDays(weekStart, offset);
      if (day.getTime() > untilInclusive.getTime()) break;
      if (isCompleted(log, toDateKey(day), routine.id)) count += 1;
    }
    return count;
  };

  let weekStart = startOfWeek(today);
  let streak = 0;
  if (doneInWeek(weekStart, today) >= routine.weeklyGoal) streak += 1;
  // 목표를 못 채운 주를 만나면 멈춘다 (최대 2년)
  for (let guard = 0; guard < 104; guard += 1) {
    weekStart = addDays(weekStart, -7);
    if (doneInWeek(weekStart, addDays(weekStart, 6)) >= routine.weeklyGoal) streak += 1;
    else break;
  }
  return { count: streak, unit: '주' };
}

/** 줄에 보여 줄 짧은 글자. 2 미만이면 보여 주지 않는다. */
export function formatStreak(streak: RoutineStreak): string | null {
  if (streak.count < 2) return null;
  return `🔥 ${streak.count}${streak.unit}`;
}

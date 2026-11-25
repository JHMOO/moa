import type { CompletionLog, ISODateKey, Routine } from '../models/types';
import {
  WEEKDAY_LABELS,
  addDays,
  startOfDay,
  startOfWeek,
  toDateKey,
} from './date';

/**
 * 주간 집계 유틸 (월~일 기준).
 *
 * 완료 로그는 평면 맵(`YYYY-MM-DD#routineId` → 완료 시각)이므로,
 * 화면에 필요한 "요일별 도트 + 이번 주 n / 목표 회" 모양은 전부 여기서 계산한다.
 * 2단계 위젯도 같은 계산을 Swift로 옮기기만 하면 된다.
 */

/** 완료 로그 키 만들기 */
export function completionKey(
  dateKey: ISODateKey,
  routineId: string,
): string {
  return `${dateKey}#${routineId}`;
}

/** 그날 그 루틴을 완료했는지 */
export function isCompleted(
  log: CompletionLog,
  dateKey: ISODateKey,
  routineId: string,
): boolean {
  return log[completionKey(dateKey, routineId)] !== undefined;
}

/** 한 주의 하루 */
export interface WeekDay {
  dateKey: ISODateKey;
  /** 월=0 … 일=6 */
  weekdayIndex: number;
  /** `월`, `화`, … */
  weekdayLabel: string;
  dayOfMonth: number;
  isToday: boolean;
  isFuture: boolean;
}

/** 기준일이 속한 주(월~일)의 7일 */
export function getWeekDays(reference: Date = new Date()): WeekDay[] {
  const monday = startOfWeek(reference);
  const today = startOfDay(reference);
  return WEEKDAY_LABELS.map((label, index) => {
    const date = addDays(monday, index);
    return {
      dateKey: toDateKey(date),
      weekdayIndex: index,
      weekdayLabel: label,
      dayOfMonth: date.getDate(),
      isToday: date.getTime() === today.getTime(),
      isFuture: date.getTime() > today.getTime(),
    };
  });
}

/** 루틴 하나의 이번 주 진행 상황 */
export interface RoutineWeekProgress {
  routineId: string;
  /** 월~일, 완료 여부 */
  completedDays: boolean[];
  /** 이번 주에 달성한 횟수 */
  completedCount: number;
  /** 주간 목표 횟수 */
  goal: number;
  /** 목표 대비 진행률 (0~1) */
  ratio: number;
  isGoalReached: boolean;
  /** 목표까지 남은 횟수 */
  remaining: number;
}

export function getRoutineWeekProgress(
  routine: Routine,
  log: CompletionLog,
  days: WeekDay[],
): RoutineWeekProgress {
  const completedDays = days.map((day) =>
    isCompleted(log, day.dateKey, routine.id),
  );
  const completedCount = completedDays.filter(Boolean).length;
  const goal = Math.max(1, Math.min(7, routine.weeklyGoal));
  return {
    routineId: routine.id,
    completedDays,
    completedCount,
    goal,
    ratio: Math.min(1, completedCount / goal),
    isGoalReached: completedCount >= goal,
    remaining: Math.max(0, goal - completedCount),
  };
}

/** 이번 주 전체 요약 */
export interface WeekSummary {
  totalCompleted: number;
  totalGoal: number;
  /** 목표를 채운 루틴 수 */
  routinesAchieved: number;
  routinesTotal: number;
  /** 그날 루틴을 하나라도 한 날의 수 */
  activeDays: number;
  /** 전체 진행률 (0~1) */
  ratio: number;
}

export function getWeekSummary(
  routines: Routine[],
  log: CompletionLog,
  days: WeekDay[],
): WeekSummary {
  let totalCompleted = 0;
  let totalGoal = 0;
  let routinesAchieved = 0;

  for (const routine of routines) {
    const progress = getRoutineWeekProgress(routine, log, days);
    totalCompleted += progress.completedCount;
    totalGoal += progress.goal;
    if (progress.isGoalReached) routinesAchieved += 1;
  }

  const activeDays = days.filter((day) =>
    routines.some((routine) => isCompleted(log, day.dateKey, routine.id)),
  ).length;

  return {
    totalCompleted,
    totalGoal,
    routinesAchieved,
    routinesTotal: routines.length,
    activeDays,
    ratio: totalGoal === 0 ? 0 : Math.min(1, totalCompleted / totalGoal),
  };
}

/** 오늘 하루 진행 상황 */
export interface DayProgress {
  completed: number;
  total: number;
  ratio: number;
  allDone: boolean;
}

export function getDayProgress(
  routines: Routine[],
  log: CompletionLog,
  dateKey: ISODateKey,
): DayProgress {
  const completed = routines.filter((routine) =>
    isCompleted(log, dateKey, routine.id),
  ).length;
  return {
    completed,
    total: routines.length,
    ratio: routines.length === 0 ? 0 : completed / routines.length,
    allDone: routines.length > 0 && completed === routines.length,
  };
}

/**
 * 오늘까지 이어진 연속 달성 일수.
 * 오늘 아직 안 했더라도 어제까지 이어졌다면 연속이 살아 있는 것으로 본다.
 */
export function getCurrentStreak(
  log: CompletionLog,
  routineId: string,
  reference: Date = new Date(),
): number {
  let cursor = startOfDay(reference);
  if (!isCompleted(log, toDateKey(cursor), routineId)) {
    cursor = addDays(cursor, -1);
  }
  let streak = 0;
  while (streak < 366 && isCompleted(log, toDateKey(cursor), routineId)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

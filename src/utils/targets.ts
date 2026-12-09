import type { CompletionLog, CountLog, Routine } from '../models/types';
import { addDays, fromDateKey, toDateKey } from './date';
import { completionKey } from './week';

/**
 * 하루 목표 횟수 (노션 1-9).
 *
 * - `atLeast` 루틴: 누를 때마다 횟수 +1, N회가 되는 순간 완료 로그에 기록된다.
 *   (그래서 달성률·위젯·연속 기록은 예전 계산을 그대로 쓴다)
 * - `atMost` 루틴: 아무것도 안 해도(0회) 그날은 달성. N회를 넘기면 달성이 아니다.
 *   완료 로그에 저장하지 않고 `resolveCompletions` 가 그때그때 만들어 준다.
 */

export function hasTarget(routine: Routine): routine is Routine & { dailyTarget: number } {
  return typeof routine.dailyTarget === 'number' && routine.dailyTarget >= 1;
}

export function isAtMost(routine: Routine): boolean {
  return hasTarget(routine) && routine.targetMode === 'atMost';
}

export function countOf(counts: CountLog | undefined, dateKey: string, routineId: string): number {
  return counts?.[completionKey(dateKey, routineId)] ?? 0;
}

/** 이 횟수면 그날 달성인지 */
export function isTargetMet(routine: Routine, count: number): boolean {
  if (!hasTarget(routine)) return count > 0;
  return routine.targetMode === 'atMost'
    ? count <= routine.dailyTarget
    : count >= routine.dailyTarget;
}

/**
 * 화면·위젯이 읽는 '달성' 로그.
 * `atMost` 루틴만 손본다: 만든 날부터 오늘까지 N회 이하인 날을 모두 달성으로 채운다.
 */
export function resolveCompletions(
  routines: readonly Routine[],
  completions: CompletionLog,
  counts: CountLog | undefined,
  todayKey: string,
): CompletionLog {
  const atMost = routines.filter(isAtMost);
  if (atMost.length === 0) return completions;

  const result: CompletionLog = { ...completions };
  const today = fromDateKey(todayKey);
  // 예전에 저장된 기록은 버리고 횟수로만 판단한다 — 지울 키는 전체를 한 번만 훑어 찾는다
  // (예전에는 atMost 루틴마다 전체를 다시 훑었다). 키 나누는 방식은 countCompletions 와 같다.
  const atMostIds = new Set(atMost.map((routine) => routine.id));
  for (const key of Object.keys(result)) {
    if (key.charAt(10) === '#') {
      if (atMostIds.has(key.slice(11))) delete result[key];
    } else if (atMost.some((routine) => key.endsWith(`#${routine.id}`))) {
      delete result[key];
    }
  }
  for (const routine of atMost) {
    const created = new Date(routine.createdAt || today.getTime());
    let day = new Date(created.getFullYear(), created.getMonth(), created.getDate());
    // 아주 오래된 루틴이라도 최근 3년까지만 채운다
    const floor = addDays(today, -366 * 3);
    if (day < floor) day = floor;
    for (; day <= today; day = addDays(day, 1)) {
      const dateKey = toDateKey(day);
      const key = completionKey(dateKey, routine.id);
      if ((counts?.[key] ?? 0) <= (routine.dailyTarget ?? 1)) result[key] = 1;
    }
  }
  return result;
}

/**
 * 달성률 칸의 진하기 (0~1, 기본 1).
 * `atLeast` 루틴은 목표를 딱 채우면 0.6, 한 번 넘길 때마다 진해져 N+2 회부터 1.
 */
export function doneIntensity(routine: Routine, count: number): number {
  if (!hasTarget(routine) || routine.targetMode === 'atMost') return 1;
  const over = count - routine.dailyTarget;
  if (over <= 0) return 0.6;
  return Math.min(1, 0.6 + over * 0.2);
}

/** 카드·줄에 붙는 횟수 표시 — 예: `2/3회`, `1/1회 이하`, `3/1회 초과` */
export function countLabel(routine: Routine, count: number): string | null {
  if (!hasTarget(routine)) return null;
  const base = `${count}/${routine.dailyTarget}회`;
  if (routine.targetMode !== 'atMost') return base;
  return count > routine.dailyTarget ? `${base} 초과` : `${base} 이하`;
}

/**
 * 목표 실패 — 빨간 표시를 띄울 날.
 * - `atMost`: N회를 넘긴 날 (오늘 포함)
 * - `atLeast`: 지난 날 중 시도는 했지만(1회 이상) N회를 못 채운 날. 오늘은 아직 진행 중이라 실패가 아니다.
 */
export function isTargetFailed(
  routine: Routine,
  count: number,
  dateKey: string,
  todayKey: string,
): boolean {
  if (!hasTarget(routine)) return false;
  if (isRestDay(routine, dateKey)) return false;
  if (routine.targetMode === 'atMost') return count > (routine.dailyTarget ?? 1);
  return dateKey < todayKey && count > 0 && count < (routine.dailyTarget ?? 1);
}

/** 쉬는 요일 목록을 정리한다 (0~6, 중복 없이, 일주일 전부는 허용하지 않는다) */
export function normalizeRestDays(value: unknown): number[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const days = Array.from(
    new Set(value.filter((day): day is number => Number.isInteger(day) && day >= 0 && day <= 6)),
  ).sort((a, b) => a - b);
  return days.length > 0 && days.length < 7 ? days : undefined;
}

/** 그날(`YYYY-MM-DD`)이 이 루틴의 쉬는 날인지 */
export function isRestDay(routine: Routine, dateKey: string): boolean {
  if (!routine.restDays || routine.restDays.length === 0) return false;
  const [year, month, day] = dateKey.split('-').map(Number);
  const weekday = new Date(year, month - 1, day).getDay();
  return routine.restDays.includes(weekday);
}

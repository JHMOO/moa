import type { Routine } from '../models/types';

/**
 * 루틴 추가/수정 시 고를 수 있는 이모지.
 * 자주 쓰는 것부터 8개씩 5줄로 배치되도록 40개를 유지한다.
 */
export const EMOJI_CHOICES = [
  '💧',
  '📚',
  '🏃',
  '💪',
  '🧘',
  '🌙',
  '☕',
  '💊',
  '🗣️',
  '✍️',
  '💻',
  '🚶',
  '🥗',
  '🛌',
  '🪥',
  '🧹',
  '🎧',
  '🧠',
  '🚴',
  '🏋️',
  '🙏',
  '🍎',
  '🥛',
  '🍵',
  '☀️',
  '🧴',
  '🧼',
  '🧺',
  '🚭',
  '🍺',
  '💰',
  '📝',
  '📵',
  '🐶',
  '🌱',
  '💌',
  '⏰',
  '🎯',
  '🎸',
  '🎨',
] as const;

/** 주간 목표 선택지 (1~7회) */
export const WEEKLY_GOAL_OPTIONS = [1, 2, 3, 4, 5, 6, 7] as const;

/** 처음 설치했을 때 들어 있는 샘플 루틴 */
export const DEFAULT_ROUTINE_SEEDS: ReadonlyArray<
  Pick<Routine, 'emoji' | 'title' | 'weeklyGoal'>
> = [
  { emoji: '💧', title: '물 마시기', weeklyGoal: 7 },
  { emoji: '🧘', title: '스트레칭 10분', weeklyGoal: 5 },
  { emoji: '🗣️', title: '영어 스피킹 10분', weeklyGoal: 5 },
];

/** 루틴 id 만들기 (2단계에서도 그대로 유지되는 안정적인 값) */
export function createRoutineId(): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `rtn_${Date.now().toString(36)}${random}`;
}

/** 샘플 루틴으로 초기 루틴 목록 만들기 */
export function createSeedRoutines(now: Date = new Date()): Routine[] {
  const createdAt = now.getTime();
  return DEFAULT_ROUTINE_SEEDS.map((seed, index) => ({
    id: createRoutineId(),
    title: seed.title,
    emoji: seed.emoji,
    weeklyGoal: seed.weeklyGoal,
    createdAt: createdAt + index,
    sortOrder: index,
  }));
}

/** 목표 횟수를 사람이 읽는 문구로 */
export function describeWeeklyGoal(goal: number): string {
  return goal >= 7 ? '매일' : `주 ${goal}회`;
}

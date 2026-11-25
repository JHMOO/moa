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

/**
 * 처음 설치했을 때 들어 있는 샘플 루틴 14개.
 *
 * 위젯(대형 2열)에 한눈에 다 들어가는 개수라서, 처음 켜도 위젯 모양을
 * 바로 확인할 수 있다. 목표 횟수와 이모지는 실제로 쓰는 일상 루틴처럼 다양하게.
 */
export const DEFAULT_ROUTINE_SEEDS: ReadonlyArray<
  Pick<Routine, 'emoji' | 'title' | 'weeklyGoal'>
> = [
  { emoji: '💧', title: '물 마시기', weeklyGoal: 7 },
  { emoji: '🧘', title: '아침 스트레칭 10분', weeklyGoal: 7 },
  { emoji: '📚', title: '책 20쪽 읽기', weeklyGoal: 5 },
  { emoji: '🏃', title: '30분 걷기', weeklyGoal: 5 },
  { emoji: '🗣️', title: '영어 스피킹 10분', weeklyGoal: 5 },
  { emoji: '💪', title: '푸시업 30개', weeklyGoal: 3 },
  { emoji: '🥗', title: '점심 샐러드', weeklyGoal: 5 },
  { emoji: '✍️', title: '하루 한 줄 일기', weeklyGoal: 7 },
  { emoji: '🪥', title: '저녁 양치', weeklyGoal: 7 },
  { emoji: '🧹', title: '방 10분 정리', weeklyGoal: 3 },
  { emoji: '💻', title: '집중해서 코딩 1시간', weeklyGoal: 4 },
  { emoji: '🌙', title: '11시 전에 눕기', weeklyGoal: 6 },
  { emoji: '💊', title: '영양제 챙겨 먹기', weeklyGoal: 7 },
  { emoji: '☀️', title: '햇빛 10분 쬐기', weeklyGoal: 4 },
];

/** 루틴 id 만들기 (2단계에서도 그대로 유지되는 안정적인 값) */
export function createRoutineId(): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `rtn_${Date.now().toString(36)}${random}`;
}

/** 샘플 루틴으로 초기 루틴 목록 만들기 */
export function createSeedRoutines(now: Date = new Date()): Routine[] {
  return createTestRoutines(now);
}

/**
 * 테스트용 루틴 14개 — 설정 탭의 버튼으로도 만들 수 있다.
 * 항상 새 id 를 발급해 기존 기록과 섞이지 않게 한다.
 */
export function createTestRoutines(now: Date = new Date()): Routine[] {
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

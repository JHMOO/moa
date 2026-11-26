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
 * 테스트용 루틴 30개 — 처음 설치할 때와 설정 탭의 '테스트용 루틴 30개 채우기'가 쓴다.
 *
 * - 이모지는 30개가 서로 겹치지 않게 골라 위젯·목록에서 한눈에 구별된다.
 * - 이름은 실제로 지킬 법한 한국어 일상 루틴으로, 길이도 짧은 것·긴 것을 섞었다.
 * - 주간 목표는 1~7회로 고르게 흩뿌려 달성률 화면의 0%·100%가 모두 보이게 했다.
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
  { emoji: '🚶', title: '계단으로 오르기', weeklyGoal: 4 },
  { emoji: '🥛', title: '우유 한 잔', weeklyGoal: 3 },
  { emoji: '🍎', title: '사과 한 개 먹기', weeklyGoal: 4 },
  { emoji: '🧠', title: '두뇌 퍼즐 10분', weeklyGoal: 2 },
  { emoji: '🚴', title: '실내 자전거 15분', weeklyGoal: 3 },
  { emoji: '🏋️', title: '스쿼트 50개', weeklyGoal: 3 },
  { emoji: '🙏', title: '감사한 일 3가지 적기', weeklyGoal: 7 },
  { emoji: '🍵', title: '따뜻한 차 한 잔', weeklyGoal: 5 },
  { emoji: '🧴', title: '자외선 차단제 바르기', weeklyGoal: 6 },
  { emoji: '🧼', title: '손 씻기 30초', weeklyGoal: 7 },
  { emoji: '🧺', title: '빨래 개기', weeklyGoal: 2 },
  { emoji: '🎧', title: '클래식 음악 10분', weeklyGoal: 3 },
  { emoji: '🛌', title: '7시간 이상 자기', weeklyGoal: 6 },
  { emoji: '⏰', title: '7시 전에 일어나기', weeklyGoal: 5 },
  { emoji: '💰', title: '가계부 쓰기', weeklyGoal: 4 },
  { emoji: '📝', title: '할 일 목록 정리', weeklyGoal: 5 },
];

/** 루틴 id 만들기 (2단계에서도 그대로 유지되는 안정적인 값) */
export function createRoutineId(): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `rtn_${Date.now().toString(36)}${random}`;
}

/** 샘플 루틴으로 초기 루틴 목록 만들기 */
export function createSeedRoutines(_now: Date = new Date()): Routine[] {
  // 처음 설치하면 빈 목록으로 시작한다. 테스트 루틴은 설정 탭의 버튼으로 만든다.
  return [];
}

/**
 * 테스트용 루틴 30개 — 설정 탭의 버튼으로도 만들 수 있다.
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

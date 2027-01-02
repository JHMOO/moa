import type { HealthWrite, TargetMode } from '../models/types';

/**
 * 루틴 추가/수정 시트의 '반복 · 목표' 줄 — 화면 없이 테스트할 수 있는 순수 함수만 둔다.
 *
 * 데이터 모델은 그대로다.
 *   - 반복: `weeklyGoal` (7 = 매일, 1~6 = 주 N회) + `restDays` (0=일 ~ 6=토)
 *   - 목표: `dailyTarget` (없으면 한 번 체크) + `targetMode` (이상·이하)
 * 주 N회와 쉬는 요일은 함께 쓸 수 있다 (예: 주 3회 · 일 쉼).
 */

export type RepeatMode = 'daily' | 'weekly';

/** 월요일부터 (값은 Date.getDay: 0=일) */
export const WEEKDAY_ORDER: ReadonlyArray<{ day: number; label: string }> = [
  { day: 1, label: '월' },
  { day: 2, label: '화' },
  { day: 3, label: '수' },
  { day: 4, label: '목' },
  { day: 5, label: '금' },
  { day: 6, label: '토' },
  { day: 0, label: '일' },
];

export function repeatModeOf(weeklyGoal: number): RepeatMode {
  return weeklyGoal >= 7 ? 'daily' : 'weekly';
}

/** 쉬는 요일을 월~일 순서의 `토·일` 로 */
export function restDaysLabel(restDays: readonly number[]): string {
  return WEEKDAY_ORDER.filter(({ day }) => restDays.includes(day))
    .map(({ label }) => label)
    .join('·');
}

/** '반복' 줄 요약 — `매일`, `주 3회`, `주 3회 · 일 쉼`, `매일 · 토·일 쉼` */
export function repeatSummary(weeklyGoal: number, restDays: readonly number[]): string {
  const base = weeklyGoal >= 7 ? '매일' : `주 ${Math.max(1, Math.round(weeklyGoal))}회`;
  const rest = restDaysLabel(restDays);
  return rest ? `${base} · ${rest} 쉼` : base;
}

/**
 * 주 N회의 최댓값 — 쉬는 요일을 뺀 날 수를 넘을 수 없고(주 N회 칸이므로) 6을 넘지 않는다.
 * (쉬는 날을 뺀 모든 날을 하려면 '매일'을 고른다)
 */
export function maxWeeklyGoal(restDays: readonly number[]): number {
  return Math.max(1, Math.min(6, 7 - restDays.length));
}

/** 주 N회를 범위 안으로 (매일=7 은 그대로) */
export function clampWeeklyGoal(weeklyGoal: number, restDays: readonly number[]): number {
  if (weeklyGoal >= 7) return 7;
  return Math.max(1, Math.min(maxWeeklyGoal(restDays), Math.round(weeklyGoal)));
}

/** 반복 방식을 바꿀 때의 주간 목표 — 주 N회로 바꾸면 3회(쉬는 날이 많으면 그만큼 줄인다) */
export function weeklyGoalForMode(
  mode: RepeatMode,
  current: number,
  restDays: readonly number[],
): number {
  if (mode === 'daily') return 7;
  if (current < 7) return clampWeeklyGoal(current, restDays);
  return clampWeeklyGoal(3, restDays);
}

/**
 * 쉬는 요일 하나를 켜고 끈다. 일주일 전부를 쉴 수는 없다(최대 6일).
 * 주 N회라면 남은 날 수를 넘지 않게 N을 줄인다.
 */
export function toggleRestDay(
  restDays: readonly number[],
  day: number,
  weeklyGoal: number,
): { restDays: number[]; weeklyGoal: number } {
  let next: number[];
  if (restDays.includes(day)) next = restDays.filter((value) => value !== day);
  else if (restDays.length >= 6) next = [...restDays];
  else next = [...restDays, day].sort((a, b) => a - b);
  return { restDays: next, weeklyGoal: clampWeeklyGoal(weeklyGoal, next) };
}

/** '목표' 줄 요약 — `한 번 체크`, `8회 이상`, `1회 이하` */
export function targetSummary(dailyTarget: number | null, targetMode: TargetMode): string {
  if (dailyTarget === null || dailyTarget < 1) return '한 번 체크';
  return `${dailyTarget}회 ${targetMode === 'atMost' ? '이하' : '이상'}`;
}

/** 횟수 세기를 처음 켤 때 기본 횟수 (예전 시트와 같다: 이하 1회, 이상 2회) */
export function defaultDailyTarget(mode: TargetMode): number {
  return mode === 'atMost' ? 1 : 2;
}

export const MIN_DAILY_TARGET = 1;
export const MAX_DAILY_TARGET = 20;

export function clampDailyTarget(value: number): number {
  return Math.max(MIN_DAILY_TARGET, Math.min(MAX_DAILY_TARGET, Math.round(value)));
}

/** '더 보기' 줄 요약 — 켜 둔 것만, 없으면 어떤 칸이 있는지 */
export function moreSummary(options: {
  healthLabel?: string | null;
  unit?: string;
  healthWrite?: HealthWrite | null;
  healthUsable: boolean;
}): string {
  const parts: string[] = [];
  if (options.healthUsable && options.healthLabel) parts.push(`${options.healthLabel} 자동 완료`);
  if (options.healthUsable && options.healthWrite)
    parts.push(`물 ${options.healthWrite.amountMl}mL 기록`);
  if (options.unit) parts.push(`단위 ${options.unit}`);
  if (parts.length > 0) return parts.join(' · ');
  return options.healthUsable ? '건강 앱 · 수치 기록' : '수치 기록';
}

/** 수정할 때 '더 보기'를 처음부터 펼쳐 둘지 — 건강 앱 연동이나 단위를 이미 쓰고 있으면 */
export function shouldExpandMore(routine: {
  health?: unknown;
  unit?: string;
  healthWrite?: unknown;
}): boolean {
  return Boolean(routine.health || routine.unit || routine.healthWrite);
}

/* ── 건강 앱에 물 기록 ── */

export const WATER_PRESETS_ML = [250, 300, 500] as const;
export const WATER_STEP_ML = 50;
export const WATER_MIN_ML = 50;
export const WATER_MAX_ML = 2000;
export const DEFAULT_WATER_ML = 250;

export function clampWaterMl(value: number): number {
  const stepped = Math.round(value / 10) * 10;
  return Math.max(WATER_MIN_ML, Math.min(WATER_MAX_ML, stepped));
}

/** 저장된 값 검사 — 잘못된 값은 버린다 */
export function normalizeHealthWrite(value: unknown): HealthWrite | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const { type, amountMl } = value as { type?: unknown; amountMl?: unknown };
  if (type !== 'water') return undefined;
  if (typeof amountMl !== 'number' || !Number.isFinite(amountMl) || amountMl <= 0) return undefined;
  return { type: 'water', amountMl: clampWaterMl(amountMl) };
}

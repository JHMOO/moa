import type { TargetMode } from '../models/types';
import { formatAmount } from './healthSync';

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

/* ── 목표: 하루에 물방울 N개 ── */

/**
 * 물방울 개수 ↔ 저장 값.
 * 물방울 1개 + 이상 = 한 번 체크 (`dailyTarget` 없음), 그 밖에는 `dailyTarget` = 물방울 수.
 * (1개 + 이하 = '하루 1회 이하' — 예: 커피 한 잔만)
 */
export function dropsOf(dailyTarget: number | null): number {
  return dailyTarget === null || dailyTarget < 1 ? 1 : clampDailyTarget(dailyTarget);
}

export function dailyTargetOf(drops: number, mode: TargetMode): number | null {
  const count = clampDailyTarget(drops);
  return count === 1 && mode === 'atLeast' ? null : count;
}

/** 물방울을 몇 개까지 하나하나 그릴지 — 넘으면 물방울 하나 + `×N` */
export const MAX_VISIBLE_DROPS = 8;

/** 이상·이하 고르기를 보여 줄지 — 2개 이상이거나, 이미 '이하'인 1개 */
export function showsTargetMode(drops: number, mode: TargetMode): boolean {
  return drops > 1 || mode === 'atMost';
}

/* ── 한 번에: 양 + 단위 ── */

/** 단위 칩 (마지막 '직접'은 화면이 따로 그린다) */
export const UNIT_CHOICES = ['mL', '잔', '정', '분', '쪽', 'km', '회'] as const;

const UNIT_RULES: Record<string, { step: number; initial: number; max: number }> = {
  mL: { step: 50, initial: 250, max: 5000 },
  L: { step: 0.1, initial: 0.5, max: 10 },
  mg: { step: 10, initial: 100, max: 2000 },
  km: { step: 0.5, initial: 1, max: 200 },
  분: { step: 5, initial: 10, max: 600 },
  쪽: { step: 5, initial: 10, max: 2000 },
};
const DEFAULT_RULE = { step: 1, initial: 1, max: 999 };

function ruleOf(unit: string) {
  return UNIT_RULES[unit] ?? DEFAULT_RULE;
}

/** 단위를 처음 고를 때의 한 번 양 */
export function defaultAmount(unit: string): number {
  return ruleOf(unit).initial;
}

/** −/+ 한 번 — 분은 10분 아래에서는 1분씩 */
export function stepAmount(value: number | null, unit: string, direction: 1 | -1): number | null {
  const rule = ruleOf(unit);
  if (value === null) return direction > 0 ? rule.initial : null;
  const step = unit === '분' && (value < 10 || (value === 10 && direction < 0)) ? 1 : rule.step;
  const next = Math.round((value + step * direction) * 10) / 10;
  if (next <= 0) return null;
  return Math.min(rule.max, next);
}

/** 직접 입력한 숫자 — 0 이하·이상한 값은 비운다 */
export function parseAmount(text: string, unit: string): number | null {
  const value = Number(text.replace(/,/g, '').replace(/\s/g, ''));
  if (!text.trim() || !Number.isFinite(value) || value <= 0) return null;
  return Math.min(ruleOf(unit).max, Math.round(value * 10) / 10);
}

/**
 * '한 번에' 아래 도움말 — `4회 채우면 2,000 mL`, `한 번 체크하면 500 mL`, `하루 2회까지 300 mg`.
 * 양이나 단위가 없으면 null.
 */
export function amountHelper(
  dailyTarget: number | null,
  mode: TargetMode,
  amount: number | null,
  unit: string,
): string | null {
  if (amount === null || !unit) return null;
  if (dailyTarget === null) return `한 번 체크하면 ${formatAmount(amount, unit)}`;
  const total = formatAmount(Math.round(amount * dailyTarget * 10) / 10, unit);
  return mode === 'atMost'
    ? `하루 ${dailyTarget}회까지 ${total}`
    : `${dailyTarget}회 채우면 ${total}`;
}

/**
 * 목표 카드 아래 한 줄 — `4번 체크하면 오늘 완료 · 하루 2,000 mL`, `한 번 체크하면 오늘 완료`,
 * `하루 2번까지 · 최대 300 mg`. 양이나 단위가 없으면 뒤 합계는 뺀다.
 */
export function goalFootnote(
  dailyTarget: number | null,
  mode: TargetMode,
  amount: number | null,
  unit: string,
): string {
  const count = dailyTarget ?? 1;
  const total =
    amount !== null && unit ? formatAmount(Math.round(amount * count * 10) / 10, unit) : null;
  if (mode === 'atMost' && dailyTarget !== null) {
    return total ? `하루 ${count}번까지 · 최대 ${total}` : `하루 ${count}번까지만 체크해요`;
  }
  const head = dailyTarget === null ? '한 번 체크하면 오늘 완료' : `${count}번 체크하면 오늘 완료`;
  return total ? `${head} · 하루 ${total}` : head;
}

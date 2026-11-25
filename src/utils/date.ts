import type { ISODateKey } from '../models/types';

/**
 * 날짜 계산 유틸. 모두 "기기 로컬 시간대" 기준이다.
 * (UTC로 바꾸면 한국 시간 새벽에 하루가 밀리므로 절대 UTC를 쓰지 않는다.)
 */

/** 월요일부터 시작하는 요일 이름 */
export const WEEKDAY_LABELS = ['월', '화', '수', '목', '금', '토', '일'] as const;

/** 월요일부터 시작하는 긴 요일 이름 */
export const WEEKDAY_LABELS_LONG = [
  '월요일',
  '화요일',
  '수요일',
  '목요일',
  '금요일',
  '토요일',
  '일요일',
] as const;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** 시/분/초를 0으로 맞춘 그날의 시작 */
export function startOfDay(date: Date): Date {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

/** 일 단위 덧셈(뺄셈). 월 경계·서머타임을 Date가 알아서 처리한다. */
export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

/** Date → `YYYY-MM-DD` (로컬 시간대) */
export function toDateKey(date: Date): ISODateKey {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** `YYYY-MM-DD` → 그날 00:00의 Date (로컬 시간대) */
export function fromDateKey(key: ISODateKey): Date {
  const [year, month, day] = key.split('-').map((part) => Number(part));
  if (!year || !month || !day) {
    return startOfDay(new Date());
  }
  return new Date(year, month - 1, day);
}

/** 오늘의 `YYYY-MM-DD` */
export function todayKey(now: Date = new Date()): ISODateKey {
  return toDateKey(now);
}

/** 월요일 00:00 (그 주의 시작) */
export function startOfWeek(reference: Date = new Date()): Date {
  const base = startOfDay(reference);
  // getDay(): 0=일 … 6=토 → 월요일이 0이 되도록 옮긴다.
  const offset = (base.getDay() + 6) % 7;
  return addDays(base, -offset);
}

/** 월요일 기준 요일 인덱스 (월=0 … 일=6) */
export function weekdayIndex(reference: Date = new Date()): number {
  return (startOfDay(reference).getDay() + 6) % 7;
}

/** `11월 25일` */
export function formatMonthDay(date: Date): string {
  return `${date.getMonth() + 1}월 ${date.getDate()}일`;
}

/** `11월 25일 수요일` */
export function formatKoreanDate(date: Date): string {
  return `${formatMonthDay(date)} ${WEEKDAY_LABELS_LONG[weekdayIndex(date)]}`;
}

/** `2026년 11월` */
export function formatYearMonth(date: Date): string {
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월`;
}

/** 그 달 1일 00:00 */
export function startOfMonth(date: Date): Date {
  const next = startOfDay(date);
  next.setDate(1);
  return next;
}

/** 달 단위 덧셈(뺄셈) — 1월 31일 + 1달은 2월 말일로 자동 보정된다 */
export function addMonths(date: Date, months: number): Date {
  const next = new Date(date);
  next.setMonth(next.getMonth() + months);
  return next;
}

/** `YYYY-MM-DD` 두 개를 로컬 날짜로 비교 — a 가 b 보다 뒤면 양수 */
export function compareDateKeys(a: ISODateKey, b: ISODateKey): number {
  if (a === b) return 0;
  return a > b ? 1 : -1;
}

/**
 * 주간 범위 라벨.
 * 같은 달이면 `11월 24일 – 30일`, 달을 넘기면 `11월 30일 – 12월 6일`.
 */
export function formatWeekRange(reference: Date = new Date()): string {
  const start = startOfWeek(reference);
  const end = addDays(start, 6);
  if (start.getMonth() === end.getMonth()) {
    return `${formatMonthDay(start)} – ${end.getDate()}일`;
  }
  return `${formatMonthDay(start)} – ${formatMonthDay(end)}`;
}

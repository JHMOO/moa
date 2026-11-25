import AsyncStorage from '@react-native-async-storage/async-storage';

import { routinePointColor } from '../constants/emojiPalette';
import type { CompletionLog, ISODateKey, PersistedState, Routine } from '../models/types';
import { startOfWeek, toDateKey } from '../utils/date';
import {
  getCurrentStreak,
  getRoutineWeekProgress,
  getWeekDays,
  isCompleted,
} from '../utils/week';
import { pickWidgetRoutines, type WidgetSettings } from './widgetSettings';

/**
 * 위젯 스냅샷 — 위젯 미리보기와 2단계 WidgetKit이 함께 읽는 평평한 JSON.
 *
 * 지금(1단계, Expo Go)은 AsyncStorage의 `WIDGET_SNAPSHOT_KEY`에 쓴다.
 * 2단계에서는 같은 JSON을 App Group 컨테이너에 그대로 쓰면 된다.
 *
 *   suite:  group.com.jhmo.dailyroutine
 *   key:    widget_snapshot
 *   value:  JSON.stringify(WidgetSnapshot)
 *
 * 위젯은 RN 런타임 밖에서 돌기 때문에, 앱이 계산한 결과를 그대로 넣어 둔다.
 * AppIntent가 위젯에서 체크를 누르면 `completions`의 해당 키만 갱신하고,
 * 앱은 다음 실행 때 `updatedAt` 기준으로 합치면 된다.
 */
export const WIDGET_SNAPSHOT_KEY = 'daily-routine-app:widget-snapshot';
export const WIDGET_SUITE = 'group.com.jhmo.dailyroutine';

/** 위젯 아이콘·목록에 필요한 루틴 하나의 상태 */
export interface WidgetRoutineItem {
  id: string;
  title: string;
  emoji: string;
  /** 이모지 포인트 컬러 — 위젯 체크·바 색 */
  color: string;
  weeklyGoal: number;
  /** 이번 주(월~일) 달성 횟수 */
  completedCount: number;
  isGoalReached: boolean;
  /** 월~일 완료 여부 */
  completedDays: boolean[];
  isCompletedToday: boolean;
  /** 오늘까지 이어진 연속 달성 일수 */
  currentStreak: number;
}

/** ① 오늘 루틴 체크 위젯 */
export interface WidgetTodayPayload {
  kind: 'today';
  title: string;
  /** 설정에 따라 위젯에 넣기로 한 루틴 수 */
  totalCount: number;
  /** 그중 오늘 완료한 수 */
  completedToday: number;
  items: WidgetRoutineItem[];
  /** 최대 개수 제한으로 접힌 항목 수 */
  hiddenCount: number;
}

/** ② 주간 달성 횟수 위젯 */
export interface WidgetWeekPayload {
  kind: 'week';
  title: string;
  weekStart: ISODateKey;
  /** 위젯에 표시하는 루틴들의 목표 합 */
  goalTotal: number;
  completedTotal: number;
  items: WidgetRoutineItem[];
  hiddenCount: number;
}

export interface WidgetSnapshot {
  version: 2;
  /** 스냅샷을 만든 시각 (epoch ms) */
  generatedAt: number;
  todayKey: ISODateKey;
  weekStart: ISODateKey;
  /** 이 스냅샷을 만든 설정 (2단계 위젯이 크기별 항목 수를 맞출 때 사용) */
  config: WidgetSettings;
  today: WidgetTodayPayload;
  week: WidgetWeekPayload;
  /** 완료 로그 원본 (위젯이 직접 토글할 때 사용) */
  completions: Record<string, number>;
}

function toItem(
  routine: Routine,
  log: CompletionLog,
  days: ReturnType<typeof getWeekDays>,
  today: ISODateKey,
  reference: Date,
): WidgetRoutineItem {
  const progress = getRoutineWeekProgress(routine, log, days);
  return {
    id: routine.id,
    title: routine.title,
    emoji: routine.emoji,
    color: routinePointColor(routine),
    weeklyGoal: progress.goal,
    completedCount: progress.completedCount,
    isGoalReached: progress.isGoalReached,
    completedDays: progress.completedDays,
    isCompletedToday: isCompleted(log, today, routine.id),
    currentStreak: getCurrentStreak(log, routine.id, reference),
  };
}

export function buildTodayWidgetPayload(
  routines: Routine[],
  log: CompletionLog,
  settings: WidgetSettings,
  reference: Date = new Date(),
): WidgetTodayPayload {
  const days = getWeekDays(reference);
  const today = toDateKey(reference);
  const selected = pickWidgetRoutines(routines, settings);
  const all = selected.map((routine) => toItem(routine, log, days, today, reference));

  const visible = settings.showCompleted
    ? all
    : all.filter((item) => !item.isCompletedToday);
  // 아직 안 한 루틴을 위로 — 위젯에서 바로 누를 것이 먼저 보이게.
  const ordered = [
    ...visible.filter((item) => !item.isCompletedToday),
    ...visible.filter((item) => item.isCompletedToday),
  ];
  const items = ordered.slice(0, settings.maxItems);

  return {
    kind: 'today',
    title: '오늘의 루틴',
    totalCount: all.length,
    completedToday: all.filter((item) => item.isCompletedToday).length,
    items,
    hiddenCount: Math.max(0, ordered.length - items.length),
  };
}

export function buildWeekWidgetPayload(
  routines: Routine[],
  log: CompletionLog,
  settings: WidgetSettings,
  reference: Date = new Date(),
): WidgetWeekPayload {
  const days = getWeekDays(reference);
  const today = toDateKey(reference);
  const selected = pickWidgetRoutines(routines, settings);
  const all = selected.map((routine) => toItem(routine, log, days, today, reference));
  const items = all.slice(0, settings.maxItems);

  return {
    kind: 'week',
    title: '이번 주 달성',
    weekStart: toDateKey(startOfWeek(reference)),
    goalTotal: items.reduce((sum, item) => sum + item.weeklyGoal, 0),
    completedTotal: items.reduce((sum, item) => sum + item.completedCount, 0),
    items,
    hiddenCount: Math.max(0, all.length - items.length),
  };
}

export function buildWidgetSnapshot(
  state: PersistedState,
  settings: WidgetSettings,
  reference: Date = new Date(),
): WidgetSnapshot {
  return {
    version: 2,
    generatedAt: Date.now(),
    todayKey: toDateKey(reference),
    weekStart: toDateKey(startOfWeek(reference)),
    config: settings,
    today: buildTodayWidgetPayload(state.routines, state.completions, settings, reference),
    week: buildWeekWidgetPayload(state.routines, state.completions, settings, reference),
    completions: { ...state.completions },
  };
}

/**
 * 스냅샷 저장. Expo Go에서는 AsyncStorage에 두고,
 * 2단계에서는 같은 JSON을 App Group `widget_snapshot`에 쓴다.
 */
export async function writeWidgetSnapshot(snapshot: WidgetSnapshot): Promise<void> {
  await AsyncStorage.setItem(WIDGET_SNAPSHOT_KEY, JSON.stringify(snapshot));
}

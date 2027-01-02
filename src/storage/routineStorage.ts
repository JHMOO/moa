import { legacyHealthWriteIds, normalizeAmountFields } from '../utils/healthSync';
import { normalizeRestDays } from '../utils/targets';
import { normalizeHealthLink } from './health';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { createSeedRoutines } from '../constants/routines';
import type { CompletionLog, CountLog, EntryLog, PersistedState, Routine } from '../models/types';

/**
 * 로컬 영속화 계층.
 *
 * - Expo Go에서 네이티브 빌드 없이 동작하도록 `@react-native-async-storage/async-storage`만 쓴다.
 * - 저장 단위는 state 하나(JSON)이고, 스키마가 바뀌면 `SCHEMA_VERSION`을 올려 마이그레이션한다.
 * - 2단계(위젯)에서는 이 상태를 App Group 공유 저장소에도 함께 쓴다
 *   (`buildWidgetSnapshot` 참고).
 */

export const STORAGE_KEY = 'daily-routine-app:state';
export const SCHEMA_VERSION = 1;

/** 처음 설치했을 때의 상태 (루틴 없음) */
export function createInitialState(now: Date = new Date()): PersistedState {
  return {
    version: SCHEMA_VERSION,
    routines: createSeedRoutines(now),
    completions: {},
    updatedAt: now.getTime(),
  };
}

function isRoutine(value: unknown): value is Routine {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.title === 'string' &&
    typeof candidate.emoji === 'string' &&
    typeof candidate.weeklyGoal === 'number'
  );
}

function normalizeCompletions(value: unknown): CompletionLog {
  if (typeof value !== 'object' || value === null) return {};
  const result: CompletionLog = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!key.includes('#')) continue;
    if (typeof raw !== 'number' || !Number.isFinite(raw)) continue;
    result[key] = raw;
  }
  return result;
}

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** 알림 시각·단위 같은 선택 필드를 검사해 남긴다 (잘못된 값은 버린다) */
function normalizeOptional(
  routine: Routine,
): Pick<
  Routine,
  'reminderTime' | 'unit' | 'amountPerAction' | 'dailyTarget' | 'targetMode' | 'restDays' | 'health'
> {
  const result: Pick<
    Routine,
    | 'reminderTime'
    | 'unit'
    | 'amountPerAction'
    | 'dailyTarget'
    | 'targetMode'
    | 'restDays'
    | 'health'
  > = {};
  const health = normalizeHealthLink(routine.health);
  if (health) result.health = health;
  const restDays = normalizeRestDays(routine.restDays);
  if (restDays) result.restDays = restDays;
  if (typeof routine.dailyTarget === 'number' && Number.isFinite(routine.dailyTarget)) {
    result.dailyTarget = Math.max(1, Math.min(20, Math.round(routine.dailyTarget)));
    result.targetMode = routine.targetMode === 'atMost' ? 'atMost' : 'atLeast';
  }
  if (typeof routine.reminderTime === 'string' && TIME_PATTERN.test(routine.reminderTime)) {
    result.reminderTime = routine.reminderTime;
  }
  // 단위 + 한 번에 양 (v1.2.21 의 루틴별 물 기록 healthWrite 도 여기서 양으로 옮긴다)
  Object.assign(result, normalizeAmountFields(routine as Routine & { healthWrite?: unknown }));
  return result;
}

export function normalizeCounts(value: unknown): CountLog {
  if (typeof value !== 'object' || value === null) return {};
  const result: CountLog = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!key.includes('#') || typeof raw !== 'number' || !Number.isFinite(raw)) continue;
    const count = Math.max(0, Math.min(99, Math.round(raw)));
    if (count > 0) result[key] = count;
  }
  return result;
}

export function normalizeEntries(value: unknown): EntryLog {
  if (typeof value !== 'object' || value === null) return {};
  const result: EntryLog = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!key.includes('#') || typeof raw !== 'object' || raw === null) continue;
    const entry = raw as Record<string, unknown>;
    const next: { value?: number; memo?: string } = {};
    if (typeof entry.value === 'number' && Number.isFinite(entry.value)) next.value = entry.value;
    if (typeof entry.memo === 'string' && entry.memo.trim()) next.memo = entry.memo.slice(0, 200);
    if (next.value !== undefined || next.memo !== undefined) result[key] = next;
  }
  return result;
}

/** 저장된 상태를 읽는다. 없거나 깨졌으면 새 상태를 만든다. */
export async function loadState(now: Date = new Date()): Promise<PersistedState> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialState(now);
      await saveState(initial);
      return initial;
    }

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      await keepCorruptCopy(raw);
      return createInitialState(now);
    }

    const candidate = parsed as Partial<PersistedState>;
    // 예전 '체크할 때 건강 앱에 물 기록' 루틴 — 설정의 건강 앱 연동으로 옮기도록 남겨 둔다
    const legacyIds = legacyHealthWriteIds(candidate.routines);
    await rememberLegacyHealthWrite(legacyIds);
    const routines = Array.isArray(candidate.routines)
      ? candidate.routines.filter(isRoutine).map((routine, index) => ({
          id: routine.id,
          title: routine.title,
          emoji: routine.emoji,
          ...normalizeOptional(routine),
          weeklyGoal: Math.max(1, Math.min(7, Math.round(routine.weeklyGoal))),
          createdAt: typeof routine.createdAt === 'number' ? routine.createdAt : 0,
          sortOrder: typeof routine.sortOrder === 'number' ? routine.sortOrder : index,
        }))
      : createSeedRoutines(now);

    const state: PersistedState = {
      version: SCHEMA_VERSION,
      routines: routines.sort((a, b) => a.sortOrder - b.sortOrder),
      completions: normalizeCompletions(candidate.completions),
      entries: normalizeEntries(candidate.entries),
      counts: normalizeCounts(candidate.counts),
      healthApplied: normalizeCompletions(candidate.healthApplied),
      updatedAt: typeof candidate.updatedAt === 'number' ? candidate.updatedAt : now.getTime(),
    };
    // 옮긴 저장본을 바로 써 둔다 — 다음에 켤 때 healthWrite 를 또 옮겨 사용자가 끈 연결을 되살리지 않게
    if (legacyIds.length > 0) await saveState(state);
    return state;
  } catch (error) {
    console.warn('[storage] 상태를 읽지 못했습니다. 새로 시작합니다.', error);
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) await keepCorruptCopy(raw);
    } catch {
      // 다시 읽기도 실패하면 남길 수 있는 게 없다
    }
    return createInitialState(now);
  }
}

/**
 * v1.2.21 의 루틴별 물 기록(healthWrite)을 켜 둔 루틴 id — 앱 설정(건강 앱 연동 › 물)으로 옮길 때까지
 * 따로 남겨 둔다. 루틴 상태와 앱 설정은 따로 저장되므로, App 이 둘 다 읽은 뒤 옮기고 지운다
 * (`takeLegacyHealthWriteIds`).
 */
export const LEGACY_HEALTH_WRITE_KEY = 'moa.legacyHealthWrite.v1';

async function rememberLegacyHealthWrite(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  try {
    const raw = await AsyncStorage.getItem(LEGACY_HEALTH_WRITE_KEY);
    const before: unknown = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(before) ? before.filter((id) => typeof id === 'string') : [];
    await AsyncStorage.setItem(
      LEGACY_HEALTH_WRITE_KEY,
      JSON.stringify([...new Set([...list, ...ids])]),
    );
  } catch {
    // 못 남기면 물 기록 연결만 다시 켜면 된다
  }
}

/** 옮길 예전 물 기록 루틴 id 를 꺼내고 지운다 */
export async function takeLegacyHealthWriteIds(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(LEGACY_HEALTH_WRITE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    await AsyncStorage.removeItem(LEGACY_HEALTH_WRITE_KEY);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

/** 읽지 못한 원본을 지우지 않고 옆 키에 보관한다 (나중에 복구할 수 있게) */
async function keepCorruptCopy(raw: string): Promise<void> {
  try {
    await AsyncStorage.setItem(`${STORAGE_KEY}:corrupt-${Date.now()}`, raw);
  } catch {
    // 보관 실패는 무시한다
  }
}

/**
 * 바깥에서 들어온 값(백업 파일)을 앱 상태로 바꾼다. 루틴 목록이 없으면 null.
 */
export function normalizeState(value: unknown, now: Date = new Date()): PersistedState | null {
  if (typeof value !== 'object' || value === null) return null;
  const candidate = value as Partial<PersistedState>;
  if (!Array.isArray(candidate.routines)) return null;
  // 같은 id 가 두 번 들어 있으면(손으로 고친 백업 등) 처음 것만 남긴다
  const seen = new Set<string>();
  const routines = candidate.routines
    .filter(isRoutine)
    .filter((routine) => routine.id !== '' && !seen.has(routine.id) && (seen.add(routine.id), true))
    .map((routine, index) => ({
      id: routine.id,
      title: routine.title,
      emoji: routine.emoji,
      ...normalizeOptional(routine),
      weeklyGoal: Math.max(1, Math.min(7, Math.round(routine.weeklyGoal))),
      createdAt: typeof routine.createdAt === 'number' ? routine.createdAt : 0,
      sortOrder: typeof routine.sortOrder === 'number' ? routine.sortOrder : index,
    }));
  return {
    version: SCHEMA_VERSION,
    routines: routines.sort((a, b) => a.sortOrder - b.sortOrder),
    completions: normalizeCompletions(candidate.completions),
    entries: normalizeEntries(candidate.entries),
    counts: normalizeCounts(candidate.counts),
    healthApplied: normalizeCompletions(candidate.healthApplied),
    updatedAt: now.getTime(),
  };
}

/** 상태를 저장한다. 실패해도 화면 동작은 계속되도록 예외를 삼키지 않고 호출부에서 처리한다. */
export async function saveState(state: PersistedState): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

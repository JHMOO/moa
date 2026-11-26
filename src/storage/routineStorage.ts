import AsyncStorage from '@react-native-async-storage/async-storage';

import { createSeedRoutines } from '../constants/routines';
import type { CompletionLog, PersistedState, Routine } from '../models/types';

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
    const routines = Array.isArray(candidate.routines)
      ? candidate.routines.filter(isRoutine).map((routine, index) => ({
          ...routine,
          weeklyGoal: Math.max(1, Math.min(7, Math.round(routine.weeklyGoal))),
          createdAt:
            typeof routine.createdAt === 'number' ? routine.createdAt : 0,
          sortOrder:
            typeof routine.sortOrder === 'number' ? routine.sortOrder : index,
        }))
      : createSeedRoutines(now);

    return {
      version: SCHEMA_VERSION,
      routines: routines.sort((a, b) => a.sortOrder - b.sortOrder),
      completions: normalizeCompletions(candidate.completions),
      updatedAt:
        typeof candidate.updatedAt === 'number'
          ? candidate.updatedAt
          : now.getTime(),
    };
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
  const routines = candidate.routines.filter(isRoutine).map((routine, index) => ({
    ...routine,
    weeklyGoal: Math.max(1, Math.min(7, Math.round(routine.weeklyGoal))),
    createdAt: typeof routine.createdAt === 'number' ? routine.createdAt : 0,
    sortOrder: typeof routine.sortOrder === 'number' ? routine.sortOrder : index,
  }));
  return {
    version: SCHEMA_VERSION,
    routines: routines.sort((a, b) => a.sortOrder - b.sortOrder),
    completions: normalizeCompletions(candidate.completions),
    updatedAt: now.getTime(),
  };
}

/** 상태를 저장한다. 실패해도 화면 동작은 계속되도록 예외를 삼키지 않고 호출부에서 처리한다. */
export async function saveState(state: PersistedState): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

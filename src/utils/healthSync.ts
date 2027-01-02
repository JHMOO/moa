import type { HealthMetric, Routine } from '../models/types';

/**
 * 설정 › 건강 앱 연동 — '기록 보내기' (물 · 카페인 · 마음챙김).
 * 화면 없이 테스트할 수 있는 순수 함수만 둔다.
 *
 * - 설정(`AppSettings.healthSync`)에 항목마다 켜짐 여부와 연결한 루틴 id 를 둔다.
 * - 한 번에 쓰는 양은 루틴의 '한 번에' 값(`amountPerAction` + `unit`)을 쓴다.
 *   항목의 단위로 바꿀 수 있을 때만 쓴다 (물: mL·L, 카페인: mg, 마음챙김: 분).
 * - 같은 건강 지표로 자동 완료도 하는 루틴은 그 항목에 연결할 수 없다
 *   (제가 쓴 기록으로 제가 체크되는 고리를 막는다).
 */

export type HealthSyncType = 'water' | 'caffeine' | 'mindful';

export interface HealthSyncItem {
  enabled: boolean;
  routineIds: string[];
}

export type HealthSyncSettings = Record<HealthSyncType, HealthSyncItem>;

export interface HealthSyncInfo {
  key: HealthSyncType;
  label: string;
  emoji: string;
  /** 건강 앱에 쓰는 단위 (화면 표시) */
  unit: string;
  /** 루틴 단위 → 이 항목 단위로 곱할 값 */
  units: Readonly<Record<string, number>>;
  /** 같은 것을 읽는 자동 완료 지표 (있으면 한 루틴에 같이 못 켠다) */
  readMetric: HealthMetric | null;
  defaultAmount: number;
  step: number;
  min: number;
  max: number;
  /** 아이콘 칸 바탕색 */
  color: string;
}

export const HEALTH_SYNC_TYPES: ReadonlyArray<HealthSyncInfo> = [
  {
    key: 'water',
    label: '물',
    emoji: '💧',
    unit: 'mL',
    units: { mL: 1, L: 1000 },
    readMetric: 'water',
    defaultAmount: 250,
    step: 50,
    min: 50,
    max: 2000,
    color: '#4A9BF5',
  },
  {
    key: 'caffeine',
    label: '카페인',
    emoji: '☕',
    unit: 'mg',
    units: { mg: 1 },
    readMetric: null,
    defaultAmount: 100,
    step: 10,
    min: 10,
    max: 600,
    color: '#AA8C6E',
  },
  {
    key: 'mindful',
    label: '마음챙김',
    emoji: '🧘',
    unit: '분',
    units: { 분: 1 },
    readMetric: 'mindful',
    defaultAmount: 10,
    step: 1,
    min: 1,
    max: 120,
    color: '#BF5AF2',
  },
];

export function healthSyncInfo(type: HealthSyncType): HealthSyncInfo {
  return HEALTH_SYNC_TYPES.find((item) => item.key === type) ?? HEALTH_SYNC_TYPES[0];
}

export const DEFAULT_HEALTH_SYNC: HealthSyncSettings = {
  water: { enabled: false, routineIds: [] },
  caffeine: { enabled: false, routineIds: [] },
  mindful: { enabled: false, routineIds: [] },
};

function normalizeItem(value: unknown): HealthSyncItem {
  if (typeof value !== 'object' || value === null) return { enabled: false, routineIds: [] };
  const { enabled, routineIds } = value as { enabled?: unknown; routineIds?: unknown };
  const ids = Array.isArray(routineIds)
    ? [...new Set(routineIds.filter((id): id is string => typeof id === 'string' && id !== ''))]
    : [];
  return { enabled: enabled === true, routineIds: ids };
}

/** 저장된 값 검사 — 없는 항목은 꺼진 채로 채운다 */
export function normalizeHealthSync(value: unknown): HealthSyncSettings {
  const source =
    typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
  return {
    water: normalizeItem(source.water),
    caffeine: normalizeItem(source.caffeine),
    mindful: normalizeItem(source.mindful),
  };
}

/** 켜진 항목이 하나라도 있는지 */
export function hasHealthSync(sync: HealthSyncSettings): boolean {
  return HEALTH_SYNC_TYPES.some(({ key }) => sync[key].enabled && sync[key].routineIds.length > 0);
}

/** 루틴의 '한 번에' 값을 그 항목 단위로 — 못 바꾸면 null */
export function healthAmountFor(
  type: HealthSyncType,
  routine: Pick<Routine, 'amountPerAction' | 'unit'>,
): number | null {
  const amount = routine.amountPerAction;
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) return null;
  const factor = routine.unit ? healthSyncInfo(type).units[routine.unit] : undefined;
  if (!factor) return null;
  return Math.round(amount * factor * 10) / 10;
}

/** 이 루틴을 그 항목에 연결할 수 없는 이유 (자동 완료가 같은 것을 읽는다) — 되면 null */
export function healthSyncConflict(
  type: HealthSyncType,
  routine: Pick<Routine, 'health'>,
): string | null {
  const info = healthSyncInfo(type);
  if (!info.readMetric || routine.health?.metric !== info.readMetric) return null;
  return `${info.label}로 자동 완료하는 루틴이라 고를 수 없어요 (같은 기록을 두 번 세게 돼요)`;
}

/** 루틴 하나가 쓰는 항목들 — 켜져 있고, 연결돼 있고, 양을 바꿀 수 있고, 겹치지 않는 것만 */
export function syncTargetsFor(
  sync: HealthSyncSettings,
  routine: Routine,
): Array<{ type: HealthSyncType; amount: number }> {
  const result: Array<{ type: HealthSyncType; amount: number }> = [];
  for (const { key } of HEALTH_SYNC_TYPES) {
    const item = sync[key];
    if (!item.enabled || !item.routineIds.includes(routine.id)) continue;
    if (healthSyncConflict(key, routine)) continue;
    const amount = healthAmountFor(key, routine);
    if (amount === null) continue;
    result.push({ type: key, amount });
  }
  return result;
}

/** 숫자 + 단위 — 영문 단위는 띄우고(500 mL), 한글 단위는 붙인다(2잔) */
export function formatAmount(value: number, unit: string): string {
  const number = value.toLocaleString('ko-KR', { maximumFractionDigits: 1 });
  return /^[A-Za-z]/.test(unit) ? `${number} ${unit}` : `${number}${unit}`;
}

function linkedRoutines(item: HealthSyncItem, routines: readonly Routine[]): Routine[] {
  return item.routineIds
    .map((id) => routines.find((routine) => routine.id === id))
    .filter((routine): routine is Routine => routine !== undefined);
}

/**
 * 켜 놓았는데 연결된 루틴이 없다 — 스위치를 켜고 루틴 고르는 시트를 그냥 닫았거나, 연결한 루틴을 다 지운 경우.
 * 이때는 아무것도 기록되지 않으니 설정 목록에서 주의 색으로 알린다.
 */
export function healthSyncNeedsRoutine(
  item: HealthSyncItem,
  routines: readonly Routine[],
): boolean {
  return item.enabled && linkedRoutines(item, routines).length === 0;
}

/**
 * 설정 목록 한 줄 아래 글 — `물 2L 마시기 · 한 번에 500 mL` / 꺼져 있고 연결 없음 `연결할 루틴 고르기` /
 * 켜져 있는데 연결 없음 `루틴을 연결해 주세요`
 */
export function healthSyncSubtitle(
  type: HealthSyncType,
  item: HealthSyncItem,
  routines: readonly Routine[],
): string {
  const linked = linkedRoutines(item, routines);
  if (linked.length === 0) return item.enabled ? '루틴을 연결해 주세요' : '연결할 루틴 고르기';
  const name =
    linked.length === 1 ? linked[0].title : `${linked[0].title} 외 ${linked.length - 1}개`;
  const amounts = linked.map((routine) => healthAmountFor(type, routine));
  if (amounts.some((amount) => amount === null)) return `${name} · 한 번에 양 정하기`;
  const unique = [...new Set(amounts)];
  if (unique.length !== 1 || unique[0] === null) return name;
  return `${name} · 한 번에 ${formatAmount(unique[0], healthSyncInfo(type).unit)}`;
}

/** 루틴 id 목록을 켜고 끈다 */
export function toggleSyncRoutine(item: HealthSyncItem, routineId: string): HealthSyncItem {
  const routineIds = item.routineIds.includes(routineId)
    ? item.routineIds.filter((id) => id !== routineId)
    : [...item.routineIds, routineId];
  return { ...item, routineIds };
}

/* ── v1.2.21 의 루틴별 '체크할 때 건강 앱에 물 기록'(healthWrite) 옮기기 ── */

interface LegacyHealthWrite {
  type?: unknown;
  amountMl?: unknown;
}

function legacyAmountMl(value: unknown): number | null {
  if (typeof value !== 'object' || value === null) return null;
  const { type, amountMl } = value as LegacyHealthWrite;
  if (type !== 'water' || typeof amountMl !== 'number' || !Number.isFinite(amountMl)) return null;
  if (amountMl <= 0) return null;
  return Math.max(10, Math.min(5000, Math.round(amountMl)));
}

/** 예전 저장본에서 물 기록을 켜 둔 루틴 id 들 */
export function legacyHealthWriteIds(routines: unknown): string[] {
  if (!Array.isArray(routines)) return [];
  const ids: string[] = [];
  for (const routine of routines) {
    if (typeof routine !== 'object' || routine === null) continue;
    const { id, healthWrite } = routine as { id?: unknown; healthWrite?: unknown };
    if (typeof id === 'string' && id !== '' && legacyAmountMl(healthWrite) !== null) ids.push(id);
  }
  return ids;
}

/** 예전 물 기록 루틴들을 설정의 '물' 항목으로 — 켜고, 루틴을 더한다 */
export function mergeLegacyHealthWrite(
  sync: HealthSyncSettings,
  routineIds: readonly string[],
): HealthSyncSettings {
  if (routineIds.length === 0) return sync;
  const ids = [...new Set([...sync.water.routineIds, ...routineIds])];
  return { ...sync, water: { enabled: true, routineIds: ids } };
}

/**
 * 루틴의 '한 번에' 양과 단위를 읽는다 (잘못된 값은 버린다).
 * - 예전 `unit`(수치 기록 단위)은 그대로 단위로 둔다 — 양이 없으면 양은 안 보인다.
 * - 예전 `healthWrite`(물 N mL)가 있고 양이 아직 없으면: 단위가 없거나 mL·L 이면 `N mL` 로 옮긴다.
 *   다른 단위(예: 잔)를 쓰던 루틴은 단위를 지키고 양은 비워 둔다 (그날 기록한 수치의 뜻이 바뀌지 않게).
 */
export function normalizeAmountFields(raw: {
  unit?: unknown;
  amountPerAction?: unknown;
  healthWrite?: unknown;
}): { unit?: string; amountPerAction?: number } {
  const result: { unit?: string; amountPerAction?: number } = {};
  if (typeof raw.unit === 'string' && raw.unit.trim()) result.unit = raw.unit.trim().slice(0, 6);
  if (
    typeof raw.amountPerAction === 'number' &&
    Number.isFinite(raw.amountPerAction) &&
    raw.amountPerAction > 0
  ) {
    result.amountPerAction = Math.min(100000, Math.round(raw.amountPerAction * 10) / 10);
  }
  const legacy = legacyAmountMl(raw.healthWrite);
  if (legacy !== null && result.amountPerAction === undefined) {
    if (!result.unit || result.unit === 'mL') {
      result.unit = 'mL';
      result.amountPerAction = legacy;
    } else if (result.unit === 'L') {
      result.amountPerAction = legacy / 1000;
    }
  }
  return result;
}

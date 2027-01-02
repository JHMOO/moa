import { Platform } from 'react-native';

import { MoaHealth } from '../../modules/moa-health';
import type { HealthLink, HealthMetric } from '../models/types';

/**
 * 건강 앱 연동 (iOS) — 루틴에 건강 지표와 목표를 붙여 두면,
 * 앱을 열 때 그날 합계를 읽어 목표를 넘긴 루틴을 자동으로 완료한다.
 * 건강 앱에 쓰는 건 설정 › 건강 앱 연동(기록 보내기: 물·카페인·마음챙김, storage/healthWrite.ts)이다.
 * 모아가 쓴 물도 합계에 들어간다 — 다른 루틴의 물 자동 완료에는 실제로 마신 물이라 그대로 센다.
 * 같은 것으로 자동 완료하는 루틴은 그 항목에 연결할 수 없다 (제가 쓴 기록으로 제가 체크되지 않게).
 */
export interface HealthMetricInfo {
  key: HealthMetric;
  label: string;
  emoji: string;
  unit: string;
  defaultGoal: number;
  presets: number[];
  /** −/+ 한 번에 바뀌는 양 */
  step: number;
}

export const HEALTH_METRICS: ReadonlyArray<HealthMetricInfo> = [
  {
    key: 'steps',
    label: '걸음',
    emoji: '👟',
    unit: '걸음',
    defaultGoal: 6000,
    presets: [3000, 6000, 8000, 10000],
    step: 500,
  },
  {
    key: 'exercise',
    label: '운동 시간',
    emoji: '🏃',
    unit: '분',
    defaultGoal: 30,
    presets: [10, 20, 30, 60],
    step: 5,
  },
  {
    key: 'workout',
    label: '운동 기록',
    emoji: '🏋️',
    unit: '분',
    defaultGoal: 20,
    presets: [10, 20, 30, 60],
    step: 5,
  },
  {
    key: 'water',
    label: '물',
    emoji: '💧',
    unit: 'mL',
    defaultGoal: 1500,
    presets: [500, 1000, 1500, 2000],
    step: 250,
  },
  {
    key: 'stretch',
    label: '스트레칭',
    emoji: '🧘',
    unit: '분',
    defaultGoal: 10,
    presets: [5, 10, 15, 30],
    step: 5,
  },
  {
    key: 'mindful',
    label: '마음챙김',
    emoji: '🌿',
    unit: '분',
    defaultGoal: 5,
    presets: [3, 5, 10, 20],
    step: 1,
  },
];

export function healthMetricInfo(metric: HealthMetric): HealthMetricInfo {
  return HEALTH_METRICS.find((item) => item.key === metric) ?? HEALTH_METRICS[0];
}

export function isHealthAvailable(): boolean {
  if (Platform.OS !== 'ios' || !MoaHealth) return false;
  try {
    return MoaHealth.isAvailable();
  } catch {
    return false;
  }
}

/**
 * 건강 앱 연동을 실제로 쓸 수 있는지 — iOS · 모듈 있음 · 서명에 HealthKit 권한이 빠지지 않았을 때만.
 * AltStore 무료 서명은 HealthKit 권한을 지우므로, 그때는 연동 UI 와 자동 완료를 숨긴다.
 * (권한 확인 함수가 없는 예전 모듈은 쓸 수 있는 것으로 본다)
 */
export function isHealthUsable(): boolean {
  if (!isHealthAvailable() || !MoaHealth) return false;
  try {
    return MoaHealth.hasEntitlement?.() !== false;
  } catch {
    return false;
  }
}

/** 처음 연동할 때 건강 앱 읽기 권한 창을 띄운다 (이미 답했으면 바로 끝난다) */
export async function requestHealthAccess(): Promise<boolean> {
  return (await requestHealthAccessDetail()) === 'ok';
}

/** 권한 요청 결과 — "ok" 또는 사용자에게 보여 줄 실패 이유 */
export async function requestHealthAccessDetail(): Promise<string> {
  if (!isHealthAvailable() || !MoaHealth) return '건강 앱 연동이 들어 있지 않은 빌드예요';
  if (MoaHealth.hasEntitlement && !MoaHealth.hasEntitlement()) {
    return '설치 과정에서 건강 앱 권한이 빠졌어요 (AltStore 무료 계정 제한일 수 있어요)';
  }
  try {
    return await MoaHealth.requestAuthorization();
  } catch (cause) {
    return cause instanceof Error ? cause.message : String(cause);
  }
}

/** 개발자 정보용 한 줄 */
export function healthDebugLine(): string {
  if (Platform.OS !== 'ios') return 'health: ios 아님';
  if (!MoaHealth) return 'health: 모듈 없음';
  let available = false;
  let entitled: boolean | string = '?';
  try {
    available = MoaHealth.isAvailable();
    if (MoaHealth.hasEntitlement) entitled = MoaHealth.hasEntitlement();
  } catch {
    // 무시
  }
  return `health: available=${available} entitlement=${entitled}`;
}

/** 그날 합계를 읽는다. 못 읽으면 빈 객체 */
export async function readHealthTotals(
  dateKey: string,
): Promise<Partial<Record<HealthMetric, number>>> {
  if (!isHealthAvailable() || !MoaHealth) return {};
  try {
    return (await MoaHealth.dayTotals(dateKey)) as Partial<Record<HealthMetric, number>>;
  } catch {
    return {};
  }
}

export function formatHealthGoal(link: HealthLink): string {
  const info = healthMetricInfo(link.metric);
  return `${info.label} ${link.goal.toLocaleString('ko-KR')}${info.unit === '걸음' ? '보' : info.unit}`;
}

const METRIC_KEYS = new Set<string>(HEALTH_METRICS.map((item) => item.key));

/** 저장된 값 검사 — 잘못된 값은 버린다 */
export function normalizeHealthLink(value: unknown): HealthLink | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const { metric, goal } = value as { metric?: unknown; goal?: unknown };
  if (typeof metric !== 'string' || !METRIC_KEYS.has(metric)) return undefined;
  if (typeof goal !== 'number' || !Number.isFinite(goal) || goal <= 0) return undefined;
  return { metric: metric as HealthMetric, goal: Math.min(100000, Math.round(goal)) };
}

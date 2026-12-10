import { Platform } from 'react-native';

import { MoaWidget } from '../../modules/moa-widget';

/**
 * 실시간 현황 (iOS Live Activity) — 루틴 하나를 잠금화면·다이내믹 아일랜드·애플워치 스마트 스택에 띄운다.
 * 워치에서 누르거나 더블 탭하면 바로 체크된다(앱을 열면 기록이 합쳐진다).
 * 활동은 최대 8시간 떠 있으므로, 앱을 열 때 고른 루틴을 다시 띄운다(`resumeLiveActivity`).
 */
export interface LiveActivityInfo {
  /** 이 빌드·기기(iOS 18 이상)에서 쓸 수 있는지 */
  supported: boolean;
  /** 설정 › 모아 › 실시간 현황이 켜져 있는지 */
  enabled: boolean;
  /** 떠 있는(또는 다시 띄울) 루틴 */
  routineId: string | null;
  running: boolean;
}

const native = Platform.OS === 'ios' && MoaWidget?.liveActivityInfo ? MoaWidget : null;

export function readLiveActivity(): LiveActivityInfo {
  const empty: LiveActivityInfo = {
    supported: false,
    enabled: false,
    routineId: null,
    running: false,
  };
  if (!native?.liveActivityInfo) return empty;
  try {
    const raw = JSON.parse(native.liveActivityInfo()) as Partial<LiveActivityInfo>;
    return {
      supported: raw.supported === true,
      enabled: raw.enabled === true,
      routineId: typeof raw.routineId === 'string' ? raw.routineId : null,
      running: raw.running === true,
    };
  } catch {
    return empty;
  }
}

export function startLiveActivity(routineId: string): boolean {
  try {
    return native?.startLiveActivity?.(routineId) ?? false;
  } catch {
    return false;
  }
}

export function endLiveActivity(): void {
  try {
    native?.endLiveActivity?.();
  } catch {
    // 끌 활동이 없으면 그냥 넘어간다
  }
}

/** 앱을 열 때 — 고른 루틴의 활동이 끝나 있으면 다시 띄운다 */
export function resumeLiveActivity(): void {
  try {
    native?.resumeLiveActivity?.();
  } catch {
    // 못 띄워도 앱은 그대로 쓸 수 있다
  }
}

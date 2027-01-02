import { requireOptionalNativeModule } from 'expo';

/** 건강 앱 브리지 (MoaHealthModule.swift). iOS 가 아니거나 모듈이 없는 빌드에서는 null */
export interface MoaHealthNativeModule {
  isAvailable(): boolean;
  /** 읽기 권한 창 — "ok" 또는 실패 이유 */
  requestAuthorization(): Promise<string>;
  /** 물 쓰기 권한(+ 읽기)까지 묻는 창 — "ok" 또는 실패 이유. 예전 빌드에는 없다 */
  requestWriteAuthorization?(): Promise<string>;
  /** 앱 서명에 HealthKit 권한이 있는지 */
  hasEntitlement?(): boolean;
  /** 그날 합계 — steps, exercise(분), water(mL), mindful(분), workout(분), stretch(분) */
  dayTotals(dateKey: string): Promise<Record<string, number>>;
  /** 물 `ml` mL 를 그 시각(ISO 8601)에 기록한다 — 쓴 샘플 UUID, 실패하면 빈 문자열 */
  saveWater?(ml: number, dateISO: string): Promise<string>;
  /** 이 앱이 쓴 물 샘플 하나를 지운다 — 지웠으면 true */
  deleteSample?(uuid: string): Promise<boolean>;
}

export const MoaHealth = requireOptionalNativeModule<MoaHealthNativeModule>('MoaHealth');

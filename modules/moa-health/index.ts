import { requireOptionalNativeModule } from 'expo';

/** 건강 앱 읽기 브리지 (MoaHealthModule.swift). iOS 가 아니거나 모듈이 없는 빌드에서는 null */
export interface MoaHealthNativeModule {
  isAvailable(): boolean;
  /** "ok" 또는 실패 이유 */
  requestAuthorization(): Promise<string>;
  /** 앱 서명에 HealthKit 권한이 있는지 */
  hasEntitlement?(): boolean;
  /** 그날 합계 — steps, exercise(분), water(mL), mindful(분), workout(분), stretch(분) */
  dayTotals(dateKey: string): Promise<Record<string, number>>;
}

export const MoaHealth = requireOptionalNativeModule<MoaHealthNativeModule>('MoaHealth');

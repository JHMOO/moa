import { requireOptionalNativeModule } from 'expo';

/** 건강 앱 브리지 (MoaHealthModule.swift). iOS 가 아니거나 모듈이 없는 빌드에서는 null */
export interface MoaHealthNativeModule {
  isAvailable(): boolean;
  /** 읽기 권한 창 — "ok" 또는 실패 이유 */
  requestAuthorization(): Promise<string>;
  /**
   * 쓰기 권한(+ 읽기)까지 묻는 창 — 켠 항목만 (`water` · `caffeine` · `mindful`).
   * "ok" 또는 실패 이유. 예전 빌드에는 없다
   */
  requestWriteAuthorization?(types: string[]): Promise<string>;
  /** 앱 서명에 HealthKit 권한이 있는지 */
  hasEntitlement?(): boolean;
  /** 그날 합계 — steps, exercise(분), water(mL), mindful(분), workout(분), stretch(분) */
  dayTotals(dateKey: string): Promise<Record<string, number>>;
  /**
   * 양을 그 시각(ISO 8601)에 기록한다 — `water`(mL) · `caffeine`(mg).
   * 쓴 샘플 UUID, 실패하면 빈 문자열
   */
  saveQuantity?(type: string, value: number, dateISO: string): Promise<string>;
  /** `minutes` 분짜리 마음챙김 기록 — `endISO` 에 끝난다. 쓴 샘플 UUID, 실패하면 빈 문자열 */
  saveMindful?(minutes: number, endISO: string): Promise<string>;
  /** 이 앱이 쓴 샘플 하나를 지운다 (물·카페인·마음챙김 어느 것이든) — 지웠으면 true */
  deleteSample?(uuid: string): Promise<boolean>;
}

export const MoaHealth = requireOptionalNativeModule<MoaHealthNativeModule>('MoaHealth');

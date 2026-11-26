import { requireOptionalNativeModule } from 'expo';

/** iOS 홈 화면 위젯 브리지 (MoaWidgetModule.swift). 위젯이 없는 빌드·안드로이드에서는 null */
export interface MoaWidgetNativeModule {
  isAvailable(): boolean;
  setSnapshot(json: string): void;
  drainPending(): string;
  debugInfo?(): string;
}

export const MoaWidget = requireOptionalNativeModule<MoaWidgetNativeModule>('MoaWidget');

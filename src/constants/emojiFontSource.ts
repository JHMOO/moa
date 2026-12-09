import type { FontSource } from 'expo-font';

/**
 * 안드로이드(기본): TossFaceFontWeb.otf (COLR 컬러 서체)를 앱이 실행될 때 불러온다.
 * iOS 는 emojiFontSource.ios.ts — 앱 번들에 넣어 둔 서체를 위젯과 같이 쓴다.
 */
export const EMOJI_FONT_FAMILY = 'Tossface';

export const EMOJI_FONT_MAP: Record<string, FontSource> = {
  [EMOJI_FONT_FAMILY]: require('../../assets/fonts/TossFaceFontWeb.otf'),
};

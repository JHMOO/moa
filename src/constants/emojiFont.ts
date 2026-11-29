import { Platform, type TextStyle } from 'react-native';

/**
 * 토스페이스 이모지 서체 (노션 1-8).
 * - iOS: TossFaceFontMac.ttf (sbix 컬러 비트맵, 애플 이모지와 같은 방식)
 * - 안드로이드: TossFaceFontWeb.otf (COLR 컬러 서체)
 * 저작권 안내: assets/fonts/TOSSFACE_LICENSE.txt (https://toss.im/tossface/copyright)
 * App.tsx 가 처음 그리기 전에 불러온다. 불러오지 못하면 시스템 이모지로 둔다.
 */
export const EMOJI_FONT_FAMILY = 'Tossface';

export const EMOJI_FONT_SOURCE =
  Platform.OS === 'ios'
    ? require('../../assets/fonts/TossFaceFontMac.ttf')
    : require('../../assets/fonts/TossFaceFontWeb.otf');

let available = false;

export function setEmojiFontAvailable(value: boolean): void {
  available = value;
}

/** 이모지 글자에 덧붙이는 스타일 — 서체가 준비되지 않았으면 비어 있다 */
export function emojiFont(): TextStyle | undefined {
  return available ? { fontFamily: EMOJI_FONT_FAMILY } : undefined;
}

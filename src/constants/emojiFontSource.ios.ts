import type { FontSource } from 'expo-font';

/**
 * iOS: TossFaceFontMac.ttf (sbix 컬러 비트맵) 는 expo-font 설정 플러그인(app.json)으로
 * 앱 번들에 한 번만 들어가고 Info.plist(UIAppFonts)로 등록된다. 그래서 JS 에서 따로 불러오지
 * 않고 PostScript 이름으로 바로 쓴다. 위젯 확장도 같은 파일을 앱 번들에서 읽어 쓰므로
 * 12.7MB 서체가 앱·위젯에 두 번 들어가지 않는다.
 */
export const EMOJI_FONT_FAMILY = 'TossFaceFontMac';

export const EMOJI_FONT_MAP: Record<string, FontSource> = {};

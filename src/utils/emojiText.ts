/**
 * 이모지 직접 입력 도우미.
 *
 * 아이폰 이모지 키보드로 들어오는 문자열에서 **마지막 이모지 1개**만 꺼낸다.
 *  - `🧘‍♀️`(ZWJ), `🧑‍💻`, `👍🏽`(피부색), `🇰🇷`(국기), `1️⃣`(키캡)처럼 여러 코드포인트로
 *    이루어진 이모지도 한 덩어리로 유지한다.
 *  - 한글·영문처럼 이모지가 아닌 글자는 버린다. (이모지 슬롯에는 이모지만)
 *
 * `Intl.Segmenter`가 있는 환경(최신 iOS 등)에서는 그래핌 단위로 자르고,
 * 없으면(Hermes 구버전) 이모지 시퀀스 정규식으로 마지막 덩어리를 찾는다.
 */

interface GraphemeSegmenter {
  segment(input: string): Iterable<{ segment: string }>;
}

function getSegmenter(): GraphemeSegmenter | null {
  const ctor = (
    Intl as unknown as {
      Segmenter?: new (
        locale?: string,
        options?: { granularity: 'grapheme' },
      ) => GraphemeSegmenter;
    }
  ).Segmenter;
  if (!ctor) return null;
  try {
    return new ctor('ko', { granularity: 'grapheme' });
  } catch {
    return null;
  }
}

/** 이모지의 기본 문자 (ZWJ·변형 선택자·피부색은 따로 붙는다) */
const BASE =
  '[\\u{1F000}-\\u{1FAFF}\\u{00A9}\\u{00AE}\\u{203C}\\u{2049}\\u{2122}\\u{2139}' +
  '\\u{2194}-\\u{21AA}\\u{2300}-\\u{23FF}\\u{25A0}-\\u{25FF}\\u{2600}-\\u{27BF}' +
  '\\u{2900}-\\u{297F}\\u{2B00}-\\u{2BFF}\\u{3030}\\u{303D}\\u{3297}\\u{3299}]';
/** 변형 선택자(FE0F)·키캡(20E3)·피부색 */
const MODIFIER = '[\\uFE0F\\u20E3\\u{1F3FB}-\\u{1F3FF}]';
/** 서브디비전 깃발의 태그 문자 */
const TAG = '[\\u{E0020}-\\u{E007F}]';
/** 두 글자 국기 */
const FLAG = '[\\u{1F1E6}-\\u{1F1FF}]{2}';
/** 숫자·#·* 키캡 */
const KEYCAP = '[0-9#*]\\uFE0F?\\u20E3';

const SEQUENCE =
  `(?:${KEYCAP}|${FLAG}|${BASE}(?:${MODIFIER}|${TAG}|\\u200D${BASE}(?:${MODIFIER}|${TAG})?)*)`;

const EMOJI_SCAN = new RegExp(SEQUENCE, 'gu');
const EMOJI_FULL = new RegExp(`^(?:${SEQUENCE})$`, 'u');
const HAS_BASE = new RegExp(BASE, 'u');
/** 숫자 키캡 하나 (1️⃣ · #️⃣) */
const KEYCAP_ONLY = new RegExp(`^(?:${KEYCAP})$`, 'u');

/** 이모지 기본 문자가 하나라도 들어 있는지 (변형 선택자만 있는 조각 걸러내기) */
function hasBase(segment: string): boolean {
  // 숫자·#·* 키캡은 기본 문자가 숫자라 따로 인정한다.
  return HAS_BASE.test(segment) || KEYCAP_ONLY.test(segment);
}

/**
 * 문자열에서 마지막 이모지 한 덩어리를 꺼낸다.
 * 이모지가 없으면 `null`.
 */
export function lastEmoji(text: string): string | null {
  if (!text) return null;

  const segmenter = getSegmenter();
  if (segmenter) {
    const parts = Array.from(segmenter.segment(text), (part) => part.segment);
    for (let index = parts.length - 1; index >= 0; index -= 1) {
      const part = parts[index];
      if (hasBase(part) && EMOJI_FULL.test(part)) return part;
    }
    return null;
  }

  const matches = text.match(EMOJI_SCAN);
  if (!matches) return null;
  for (let index = matches.length - 1; index >= 0; index -= 1) {
    if (hasBase(matches[index])) return matches[index];
  }
  return null;
}

/** 문자열 전체가 이모지 한 덩어리인지 (저장된 값 검사용) */
export function isEmoji(text: string): boolean {
  return hasBase(text) && EMOJI_FULL.test(text);
}

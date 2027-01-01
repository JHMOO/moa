import type { Routine } from '../models/types';

/**
 * 이모지 → 포인트 컬러.
 *
 * 달성률 화면의 월간·연간 사각박스(잔디)는 "완료한 날"을 그 루틴의 이모지에 맞는
 * 색으로 채운다. 그래야 여러 루틴이 한 화면에 있어도 색만 보고 구분된다.
 * 라이트/다크 모두에서 읽히도록 중간 밝기(iOS 시스템 컬러 계열)로 맞췄다.
 */
export const EMOJI_POINT_COLORS: Record<string, string> = {
  '💧': '#0A84FF',
  '🥛': '#8E8E93',
  '🍵': '#30B0C7',
  '☕': '#A2845E',
  '🧘': '#5E5CE6',
  '🙏': '#BF5AF2',
  '📚': '#FF9F0A',
  '✍️': '#FF9F0A',
  '🗣️': '#32ADE6',
  '💻': '#5E5CE6',
  '🧠': '#AF52DE',
  '🎧': '#FF2D55',
  '🎸': '#FF6B22',
  '🎨': '#FF375F',
  '🏃': '#FF6B22',
  '🚶': '#34C759',
  '🚴': '#30B0C7',
  '🏋️': '#FF3B30',
  '💪': '#FF3B30',
  '🥗': '#34C759',
  '🍎': '#FF3B30',
  '💊': '#FF9F0A',
  '🛌': '#5E5CE6',
  '🌙': '#5E5CE6',
  '☀️': '#FFCC00',
  '🪥': '#32ADE6',
  '🧴': '#FF2D55',
  '🧼': '#30B0C7',
  '🧹': '#A2845E',
  '🧺': '#32ADE6',
  '🚭': '#34C759',
  '🍺': '#FF9F0A',
  '💰': '#FFCC00',
  '📝': '#FF9F0A',
  '📵': '#FF3B30',
  '🐶': '#FF9F0A',
  '🌱': '#34C759',
  '💌': '#FF2D55',
  '⏰': '#FF6B22',
  '🎯': '#FF375F',
};

/** 이모지 매핑이 없는 루틴에 순서대로 돌려 쓰는 기본 팔레트 */
export const DEFAULT_POINT_COLORS = [
  '#0A84FF',
  '#34C759',
  '#FF9F0A',
  '#FF375F',
  '#BF5AF2',
  '#30B0C7',
  '#FF6B22',
  '#5E5CE6',
  '#FFCC00',
  '#A2845E',
] as const;

/** 문자열 → 안정적인 해시 (같은 문자열은 언제나 같은 값) */
function hashId(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) % 100_000;
  }
  return hash;
}

/**
 * 루틴 하나의 포인트 컬러.
 *
 * 목록에 없는 이모지(아이폰 키보드로 직접 넣은 어떤 이모지든)는
 * 이모지 코드포인트 해시로 기본 팔레트에서 하나를 고른다 — 같은 이모지는
 * 언제나 같은 색을 받고, 이모지가 비어 있을 때만 루틴 id를 쓴다.
 */
export function routinePointColor(routine: Pick<Routine, 'id' | 'emoji'>): string {
  const mapped = EMOJI_POINT_COLORS[routine.emoji];
  if (mapped) return mapped;
  const seed = routine.emoji.trim() || routine.id;
  return DEFAULT_POINT_COLORS[hashId(seed) % DEFAULT_POINT_COLORS.length];
}

/**
 * 색 위에 얹을 글자(체크 ✓) 색 — 밝은 색(노랑·주황·연두)에는 어두운 글자,
 * 어두운 색에는 흰 글자. 색의 상대 밝기(Rec. 709)로 고른다.
 */
export function readableInk(hex: string): string {
  const normalized = hex.replace('#', '');
  if (normalized.length !== 6) return '#FFFFFF';
  const r = parseInt(normalized.slice(0, 2), 16) / 255;
  const g = parseInt(normalized.slice(2, 4), 16) / 255;
  const b = parseInt(normalized.slice(4, 6), 16) / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.62 ? '#111111' : '#FFFFFF';
}

/** `#0A84FF` + 투명도 → `rgba(10, 132, 255, 0.12)` */
export function withAlpha(hex: string, alpha: number): string {
  const normalized = hex.replace('#', '');
  if (normalized.length !== 6) return hex;
  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

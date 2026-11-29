import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme, type ViewStyle } from 'react-native';

import { withAlpha } from './constants/emojiPalette';
import {
  DEFAULT_APP_SETTINGS,
  POINT_COLOR,
  type DesignStyle,
  type ThemeMode,
} from './storage/appSettings';

/**
 * 미니멀 팔레트 — 따뜻한 오프화이트 / 딥 다크.
 *
 * 유리 카드·블러·그라디언트·그림자를 모두 걷어내고,
 *  - 바탕: 라이트 `#FAF9F6` / 다크 `#1C1C1E` (순수 블랙 대신 짙은 그레이)
 *  - 항목 구분: 1px 헤어라인(`separator`)
 *  - 강조: 루틴 이모지의 포인트 컬러 + 앱 포인트 컬러(`tint`)
 * 만 남긴다. 화면 코드는 항상 `useTheme()`의 colors만 쓴다.
 *
 * 테마(시스템·라이트·다크)는 설정 탭에서 고르고, 포인트 컬러는
 * 아이콘의 파랑(`POINT_COLOR`)으로 고정이다. `ThemeProvider`가 테마를
 * 모든 화면에 내려 준다.
 */
export interface ThemeColors {
  /** 화면 바탕 */
  background: string;
  /** 카드 대신 쓰는 아주 얕은 면 (떠 있는 탭바·모달 바닥) */
  surface: string;
  /** 입력·칩·세그먼트 트랙처럼 한 단계 들어간 면 */
  fill: string;

  /** 기본 글자 */
  label: string;
  /** 보조 글자 */
  secondaryLabel: string;
  /** 3순위 글자 (요일, 힌트, 미래 날짜) */
  tertiaryLabel: string;

  /** 행 사이 1px 헤어라인 */
  separator: string;
  /** 동그라미·입력 테두리 */
  hairline: string;

  /** 앱 포인트 컬러 (플로팅 + 버튼·스위치·오늘 점) — 아이콘의 파랑 */
  tint: string;
  /** 포인트 색의 연한 배경 */
  tintSoft: string;
  /** 포인트 색 위 글자 */
  onTint: string;
  /** 삭제 등 위험 동작 */
  danger: string;
  /** 아직 채우지 않은 칸 */
  track: string;

  /** 위젯 미리보기 바탕 */
  widget: string;
  /** 위젯 안쪽 블록 */
  widgetFill: string;
  /** 위젯 테두리 */
  widgetBorder: string;
}

/** 포인트 색을 뺀 나머지 — 라이트/다크 각각 고정 */
type BasePalette = Omit<ThemeColors, 'tint' | 'tintSoft' | 'onTint'>;

const lightBase: BasePalette = {
  background: '#FAF9F6',
  surface: '#FFFFFF',
  fill: '#F1EFE9',

  label: '#111111',
  secondaryLabel: '#7A756C',
  tertiaryLabel: '#ACA69C',

  separator: '#E7E3DA',
  hairline: '#D8D2C7',

  danger: '#E5484D',
  track: '#EFECE6',

  widget: '#FFFFFF',
  widgetFill: '#F4F2ED',
  widgetBorder: '#E9E5DD',
};

/**
 * 다크 테마 — 순수 블랙(#000000) 대신 짙은 그레이를 쓴다.
 *
 * 블랙 바탕에서는 헤어라인·비활성 글자가 "꺼진 픽셀"처럼 묻혀 라이트 모드보다
 * 읽기 어려웠다. 그래서 바탕을 한 톤 올리고(#1C1C1E), 떠 있는 면을 두 단계 더 밝게
 * 쌓아(#25272C → #2C2E33) 층이 눈에 보이게 했다. 글자·구분선도 명도를 올려
 * 라이트 모드와 같은 대비(본문 약 13:1, 보조 글자 약 7:1, 구분선 약 2:1)를 만든다.
 */
const darkBase: BasePalette = {
  /** 화면 바탕 — 짙은 그레이 */
  background: '#1C1C1E',
  /** 카드·모달·탭바 — 바탕보다 한 톤 밝은 그레이 */
  surface: '#25272C',
  /** 입력·칩·세그먼트 트랙 — 한 단계 더 들어간 면 */
  fill: '#2C2E33',

  /** 기본 글자 — 순백 대신 살짝 푸른 회백 */
  label: '#F2F4F8',
  /** 보조 글자 */
  secondaryLabel: '#A6AAB3',
  /** 3순위 글자 (요일, 힌트, 미래 날짜) — 바탕 대비 4.6:1 이상 */
  tertiaryLabel: '#858A94',

  /** 행 사이 1px 헤어라인 — 바탕에서 또렷하게 보이는 명도 */
  separator: '#383B42',
  /** 동그라미·입력 테두리 */
  hairline: '#43474F',

  danger: '#FF6B61',
  track: '#2C2E33',

  widget: '#1F2126',
  widgetFill: '#2A2D33',
  widgetBorder: '#3A3D44',
};

/** 앱 포인트 컬러(아이콘의 파랑)를 입힌 팔레트 하나 */
function buildColors(isDark: boolean): ThemeColors {
  const base = isDark ? darkBase : lightBase;
  const tint = isDark ? POINT_COLOR.dark : POINT_COLOR.light;
  return {
    ...base,
    tint,
    tintSoft: withAlpha(tint, isDark ? 0.18 : 0.14),
    onTint: isDark ? POINT_COLOR.onDark : POINT_COLOR.onLight,
  };
}

/**
 * 뉴모피즘 (노션 1-7) — 바탕과 같은 색의 면을 빛(왼쪽 위)과 그림자(오른쪽 아래)로
 * 살짝 띄우거나(raised) 눌러 넣는다(inset). 그림자는 RN `boxShadow`(여러 겹·inset 지원).
 * 바탕이 너무 희면 밝은 빛이 안 보이므로 뉴모피즘에서는 바탕을 한 톤 내린다.
 */
export interface NeuStyles {
  /** 떠 있는 카드·탭바 */
  raised: ViewStyle;
  /** 작은 버튼·칩·세그먼트 손잡이 */
  raisedSmall: ViewStyle;
  /** 눌려 들어간 면 (완료한 카드, 입력·트랙) */
  inset: ViewStyle;
}

const neuLight = {
  colors: {
    background: '#ECEAE5',
    surface: '#ECEAE5',
    fill: '#E4E1DB',
    track: '#DEDAD3',
    separator: '#DCD8D0',
  },
  styles: {
    raised: {
      boxShadow: '-5px -5px 12px rgba(255,255,255,0.85), 5px 5px 12px rgba(150,140,125,0.35)',
    },
    raisedSmall: {
      boxShadow: '-3px -3px 6px rgba(255,255,255,0.85), 3px 3px 6px rgba(150,140,125,0.32)',
    },
    inset: {
      boxShadow:
        'inset 3px 3px 6px rgba(150,140,125,0.35), inset -3px -3px 6px rgba(255,255,255,0.85)',
    },
  } satisfies NeuStyles,
};

const neuDark = {
  colors: {
    background: '#23252A',
    surface: '#23252A',
    fill: '#1F2125',
    track: '#2C2F35',
    separator: '#30333A',
  },
  styles: {
    raised: {
      boxShadow: '-4px -4px 10px rgba(255,255,255,0.05), 5px 5px 12px rgba(0,0,0,0.55)',
    },
    raisedSmall: {
      boxShadow: '-2px -2px 5px rgba(255,255,255,0.05), 3px 3px 6px rgba(0,0,0,0.5)',
    },
    inset: {
      boxShadow: 'inset 3px 3px 6px rgba(0,0,0,0.5), inset -3px -3px 6px rgba(255,255,255,0.05)',
    },
  } satisfies NeuStyles,
};

interface ThemePrefs {
  mode: ThemeMode;
  design: DesignStyle;
}

const ThemeContext = createContext<ThemePrefs>({
  mode: DEFAULT_APP_SETTINGS.themeMode,
  design: DEFAULT_APP_SETTINGS.designStyle,
});

/** 설정 탭에서 고른 테마를 앱 전체에 내려 준다 (포인트 컬러는 고정) */
export function ThemeProvider({
  mode,
  design = DEFAULT_APP_SETTINGS.designStyle,
  children,
}: {
  mode: ThemeMode;
  design?: DesignStyle;
  children: ReactNode;
}) {
  const value = useMemo<ThemePrefs>(() => ({ mode, design }), [mode, design]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** 화면·컴포넌트에서 쓰는 색과 지금 다크인지 */
export function useTheme(): {
  colors: ThemeColors;
  isDark: boolean;
  /** 뉴모피즘일 때만 — 기본(평면) 디자인이면 null */
  neu: NeuStyles | null;
} {
  const { mode, design } = useContext(ThemeContext);
  const scheme = useColorScheme();
  const isDark = mode === 'system' ? scheme === 'dark' : mode === 'dark';
  return useMemo(() => {
    const base = buildColors(isDark);
    if (design !== 'neu') return { colors: base, isDark, neu: null };
    const preset = isDark ? neuDark : neuLight;
    return { colors: { ...base, ...preset.colors }, isDark, neu: preset.styles };
  }, [isDark, design]);
}

/** 여러 화면에서 함께 쓰는 모서리 반경 */
export const RADIUS = {
  card: 16,
  tile: 14,
  row: 12,
  pill: 999,
} as const;

/** 화면 가장자리 여백 */
export const SCREEN_PADDING = 18;

/** 플로팅 탭바 (화면 아래 여백 계산용) */
export const TAB_BAR_HEIGHT = 54;
/** 탭바와 화면 아래 사이 */
export const TAB_BAR_GAP = 12;
/** 탭바 위로 띄우는 + 버튼과 탭바 사이 */
export const FAB_GAP = 12;

/** 오른쪽 아래 동그란 + 버튼 */
export const FAB_SIZE = 56;

/** 탭바의 아래 좌표 */
export function tabBarBottom(bottomInset: number): number {
  return Math.max(bottomInset, 10) + TAB_BAR_GAP;
}

/** + 버튼의 아래 좌표 — 탭바 바로 위 */
export function fabBottom(bottomInset: number): number {
  return tabBarBottom(bottomInset) + TAB_BAR_HEIGHT + FAB_GAP;
}

/**
 * 화면 목록이 탭바·+ 버튼에 가리지 않도록 주는 아래 여백.
 * + 버튼이 탭바 위로 올라온 만큼 더 넉넉히 준다.
 */
export function floatingBottomPadding(bottomInset: number): number {
  return fabBottom(bottomInset) + FAB_SIZE + 18;
}

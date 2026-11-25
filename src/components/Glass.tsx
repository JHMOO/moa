import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { RADIUS, useTheme } from '../theme';

/**
 * 토스 스타일 "맑은 글래스" 표면.
 *
 * 레퍼런스 카드처럼 깨끗한 밀키 화이트 한 겹에 얇은 테두리만 얹는다.
 *   1. BlurView        — 뒤 배경을 아주 살짝 흐려 유리 질감을 준다
 *   2. glassFill/sheen — 밀키 화이트 채움 + 위에서 아래로 사라지는 광택
 *   3. 1px 실루엣 테두리 + 안쪽 밝은 베벨 — 선명하지만 과하지 않은 경계
 *   4. 상단 하이라이트 — 위쪽 모서리에만 걸리는 밝은 선
 *   5. (선택) 블루 틴트 — 강조 카드의 아래쪽에만 아주 옅게 까는 포인트
 *
 * 카드가 많아도 무겁지 않도록 BlurView는 "큰 면"에만 쓴다.
 * (행 하나하나에는 유리 대신 구분선과 배경 대비를 준다 — 밀도와 구분을 함께 지키는 방법)
 */
export const SURFACE_FILL = {
  position: 'absolute',
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
} as const;

interface GlassSurfaceProps {
  children?: ReactNode;
  /** 모서리 반경 (기본: 카드) */
  radius?: number;
  /** 뒤 배경 흐림 강도 (1~100) */
  intensity?: number;
  /** 탭바·세그먼트처럼 조금 더 진한 유리 */
  strong?: boolean;
  /** 그림자 없이 (이미 부모가 그림자를 줄 때) */
  flat?: boolean;
  /** 아래쪽에 아주 옅은 블루 틴트를 깔아 강조 카드로 만든다 */
  tint?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}

export function GlassSurface({
  children,
  radius = RADIUS.card,
  intensity = 30,
  strong = false,
  flat = false,
  tint = false,
  style,
  contentStyle,
}: GlassSurfaceProps) {
  const { colors, isDark } = useTheme();

  return (
    <View
      style={[
        !flat && {
          shadowColor: colors.glassShadow,
          shadowOpacity: 1,
          shadowRadius: isDark ? 16 : 22,
          shadowOffset: { width: 0, height: isDark ? 7 : 10 },
          elevation: 7,
        },
        { borderRadius: radius },
        style,
      ]}
    >
      <View
        style={{
          borderRadius: radius,
          overflow: 'hidden',
          backgroundColor: strong ? colors.glassFillStrong : colors.glassFill,
        }}
      >
        <BlurView
          intensity={intensity}
          tint={isDark ? 'dark' : 'light'}
          style={SURFACE_FILL}
          pointerEvents="none"
        />
        <LinearGradient
          colors={colors.glassSheen}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={SURFACE_FILL}
          pointerEvents="none"
        />

        {/* 아래쪽에 깔리는 아주 옅은 그늘 — 유리에 두께를 준다 */}
        <LinearGradient
          colors={['rgba(0,0,0,0)', colors.glassShade]}
          start={{ x: 0.5, y: 0.6 }}
          end={{ x: 0.5, y: 1 }}
          style={SURFACE_FILL}
          pointerEvents="none"
        />

        {/* 강조 카드: 아래쪽에만 블루 틴트를 살짝 */}
        {tint ? (
          <LinearGradient
            colors={colors.glassTint}
            start={{ x: 0.5, y: 0.45 }}
            end={{ x: 0.5, y: 1 }}
            style={SURFACE_FILL}
            pointerEvents="none"
          />
        ) : null}

        {/* 위쪽 모서리에만 걸리는 빛나는 1px */}
        <LinearGradient
          colors={['rgba(255,255,255,0)', colors.glassHighlight, 'rgba(255,255,255,0)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.topEdge}
          pointerEvents="none"
        />

        {/* 얇고 선명한 1px 실루엣 테두리 */}
        <View
          pointerEvents="none"
          style={[
            SURFACE_FILL,
            {
              borderRadius: radius,
              borderWidth: 1,
              borderColor: colors.glassBorder,
            },
          ]}
        />

        {/* 안쪽으로 한 겹 더 — 빛이 유리 끝에서 한 번 더 꺾이는 베벨 */}
        <View
          pointerEvents="none"
          style={[
            SURFACE_FILL,
            {
              borderRadius: Math.max(0, radius - 1.5),
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: colors.glassBorderSoft,
              margin: 1.5,
            },
          ]}
        />

        <View style={contentStyle}>{children}</View>
      </View>
    </View>
  );
}

/** 화면 배경: 아주 은은한 쿨그레이 세로 그라디언트 + 위쪽의 옅은 빛 (광원 오브 없음) */
export function GlassBackdrop() {
  const { colors } = useTheme();

  return (
    <View pointerEvents="none" style={SURFACE_FILL}>
      <LinearGradient
        colors={colors.backdrop}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.55, y: 1 }}
        style={SURFACE_FILL}
      />
      {/* 위쪽에서 스며드는 빛 — 화면을 밝고 맑게 잡아 준다 */}
      <LinearGradient
        colors={[colors.backdropLight, 'rgba(255,255,255,0)']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.topLight}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  topEdge: {
    position: 'absolute',
    top: 0,
    left: 10,
    right: 10,
    height: 1,
    borderRadius: 1,
    opacity: Platform.OS === 'android' ? 0.7 : 0.9,
  },
  topLight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 320,
  },
});

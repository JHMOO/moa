import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { RADIUS, useTheme } from '../theme';

/**
 * Apple Liquid Glass 표면.
 *
 * 한 겹이 아니라 네 겹을 포개서 만든다.
 *   1. BlurView        — 뒤에 있는 배경(그라디언트·오브·다른 카드)을 흐린다
 *   2. glassFill/sheen — 유리 자체의 반투명 색과 위에서 아래로 사라지는 광택
 *   3. 1px 테두리      — 빛을 받는 유리 모서리(specular highlight)
 *   4. 상단 하이라이트 — 위쪽 모서리에만 걸리는 밝은 선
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
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}

export function GlassSurface({
  children,
  radius = RADIUS.card,
  intensity = 26,
  strong = false,
  flat = false,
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
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 8 },
          elevation: 8,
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
          end={{ x: 0.4, y: 1 }}
          style={SURFACE_FILL}
          pointerEvents="none"
        />

        {/* 아래쪽에 깔리는 그늘 — 유리에 두께를 준다 */}
        <LinearGradient
          colors={['rgba(0,0,0,0)', colors.glassShade]}
          start={{ x: 0.5, y: 0.55 }}
          end={{ x: 0.5, y: 1 }}
          style={SURFACE_FILL}
          pointerEvents="none"
        />

        {/* 위쪽 모서리에만 걸리는 빛나는 1px */}
        <LinearGradient
          colors={['rgba(255,255,255,0)', colors.glassHighlight, 'rgba(255,255,255,0)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.topEdge}
          pointerEvents="none"
        />

        {/* 유리 전체를 감싸는 1px 반사 테두리 */}
        <View
          pointerEvents="none"
          style={[
            SURFACE_FILL,
            {
              borderRadius: radius,
              borderWidth: StyleSheet.hairlineWidth * 2,
              borderColor: colors.glassBorder,
            },
          ]}
        />

        {/* 테두리 안쪽으로 한 겹 더 — 빛이 유리 끝에서 한 번 더 꺾이는 느낌 */}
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

/** 화면 배경: 그라디언트 + 은은한 광원 3개 (리퀴드 글래스가 비출 배경) */
export function GlassBackdrop() {
  const { colors } = useTheme();

  return (
    <View pointerEvents="none" style={SURFACE_FILL}>
      <LinearGradient
        colors={colors.backdrop}
        start={{ x: 0.05, y: 0 }}
        end={{ x: 0.6, y: 1 }}
        style={SURFACE_FILL}
      />
      <LinearGradient
        colors={[colors.orbA, 'rgba(255,255,255,0)']}
        start={{ x: 0.1, y: 0.1 }}
        end={{ x: 1, y: 1 }}
        style={[styles.orb, styles.orbTop]}
      />
      <LinearGradient
        colors={[colors.orbB, 'rgba(255,255,255,0)']}
        start={{ x: 0.9, y: 0 }}
        end={{ x: 0.1, y: 1 }}
        style={[styles.orb, styles.orbMid]}
      />
      <LinearGradient
        colors={[colors.orbC, 'rgba(255,255,255,0)']}
        start={{ x: 0.2, y: 1 }}
        end={{ x: 1, y: 0.1 }}
        style={[styles.orb, styles.orbBottom]}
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
    height: 1.5,
    borderRadius: 1,
    opacity: Platform.OS === 'android' ? 0.7 : 0.9,
  },
  orb: {
    position: 'absolute',
    borderRadius: 999,
  },
  orbTop: {
    width: 340,
    height: 340,
    top: -130,
    left: -110,
  },
  orbMid: {
    width: 300,
    height: 300,
    top: 210,
    right: -150,
  },
  orbBottom: {
    width: 380,
    height: 380,
    bottom: -210,
    left: -120,
  },
});

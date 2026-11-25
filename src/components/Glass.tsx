import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { withAlpha } from '../constants/emojiPalette';
import { RADIUS, useTheme } from '../theme';

/**
 * Apple HIG › Materials 의 "Liquid Glass" 표면.
 *
 * 반투명 유리는 **뒤를 비추고 굴절시키는 것**이 핵심이라, 층을 이렇게 쌓는다.
 *   1. BlurView(45~55)   — 뒤 배경(광원·카드)을 실제로 흐려 유리 너머가 보이게
 *   2. glassFill 0.52~0.62 — 밀키 프로스트 한 겹 (불투명도가 높으면 유리가 죽는다)
 *   3. 표면 광택·안쪽 글로우·아래쪽 그늘 — 유리에 두께와 방향을 준다
 *   4. 상단·좌측 1px specular rim — 빛을 받는 유리 모서리의 또렷한 반사
 *   5. 1px 실루엣 테두리 + 안쪽 베벨 — 경계는 선명하게 유지
 *   6. (선택) 블루 틴트 — 강조 카드 하단에만 아주 옅게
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
  /** 뒤 배경 흐림 강도 (1~100). HIG 유리 질감은 45~55 */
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
  intensity = 50,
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
          shadowRadius: isDark ? 18 : 24,
          shadowOffset: { width: 0, height: isDark ? 8 : 11 },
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
          start={{ x: 0.08, y: 0 }}
          end={{ x: 0.7, y: 0.95 }}
          style={SURFACE_FILL}
          pointerEvents="none"
        />

        {/* 위쪽에서 스며드는 안쪽 글로우 — 유리 두께의 윗면이 밝다 */}
        <LinearGradient
          colors={[colors.glassInnerGlow, 'rgba(255,255,255,0)']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.innerGlow}
          pointerEvents="none"
        />

        {/* 아래쪽에 깔리는 아주 옅은 그늘 — 유리에 두께를 준다 */}
        <LinearGradient
          colors={['rgba(0,0,0,0)', colors.glassShade]}
          start={{ x: 0.5, y: 0.55 }}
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

        {/* 상단 1px specular rim — 유리 윗면이 빛을 받아 반짝이는 선 */}
        <LinearGradient
          colors={['rgba(255,255,255,0)', colors.glassRim, 'rgba(255,255,255,0)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.topRim}
          pointerEvents="none"
        />

        {/* 좌측 1px specular rim — 빛이 왼쪽 위에서 온다는 방향을 만든다 */}
        <LinearGradient
          colors={[colors.glassRim, colors.glassRimSoft, 'rgba(255,255,255,0)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={styles.leftRim}
          pointerEvents="none"
        />

        {/* 하단 모서리의 얇은 그늘 — 반사와 대비되어 유리 두께가 또렷해진다 */}
        <LinearGradient
          colors={['rgba(0,0,0,0)', colors.glassShade]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.bottomRim}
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

/**
 * 화면 배경 — 유리가 비출 "빛의 지형".
 *
 * 보라·핑크 없이 시원한 하늘/아이스블루 톤만 쓴다.
 *   1. 위아래로 깊어지는 4단 그라디언트
 *   2. 절제된 광원(오브): 오른쪽 위 실버, 왼쪽 블루, 아래쪽 아이스
 *   3. 오브 경계를 녹이는 얕은 전면 블러 — 카드의 BlurView가 굴절할 결을 만든다
 *   4. 위쪽의 옅은 빛 + 아래쪽의 짙은 그늘
 */
export function GlassBackdrop() {
  const { colors, isDark } = useTheme();
  const [blue, silver, ice] = colors.backdropOrbs;

  return (
    <View pointerEvents="none" style={SURFACE_FILL}>
      <LinearGradient
        colors={colors.backdrop}
        start={{ x: 0.12, y: 0 }}
        end={{ x: 0.82, y: 1 }}
        style={SURFACE_FILL}
      />

      <View style={SURFACE_FILL}>
        {/* 오른쪽 위의 실버 광원 */}
        <LinearGradient
          colors={[withAlpha(silver, isDark ? 0.16 : 0.85), withAlpha(silver, 0)]}
          start={{ x: 0.3, y: 0.2 }}
          end={{ x: 0.9, y: 0.95 }}
          style={[styles.orb, styles.orbTopRight]}
        />
        {/* 왼쪽의 블루 광원 */}
        <LinearGradient
          colors={[withAlpha(blue, isDark ? 0.34 : 0.42), withAlpha(blue, 0)]}
          start={{ x: 0.2, y: 0.2 }}
          end={{ x: 0.85, y: 0.9 }}
          style={[styles.orb, styles.orbLeft]}
        />
        {/* 아래쪽의 아이스 광원 */}
        <LinearGradient
          colors={[withAlpha(ice, isDark ? 0.26 : 0.34), withAlpha(ice, 0)]}
          start={{ x: 0.7, y: 0.15 }}
          end={{ x: 0.15, y: 0.9 }}
          style={[styles.orb, styles.orbBottom]}
        />
        {/* 유리 표면을 비스듬히 가로지르는 은은한 빛줄기 */}
        <LinearGradient
          colors={[
            'rgba(255,255,255,0)',
            withAlpha(silver, isDark ? 0.08 : 0.36),
            'rgba(255,255,255,0)',
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.lightSweep}
        />
      </View>

      {/* 오브의 경계를 부드럽게 녹인다 — 뒤에 무엇이 있는지가 유리에 비치도록 */}
      <BlurView
        intensity={isDark ? 24 : 28}
        tint={isDark ? 'dark' : 'light'}
        style={SURFACE_FILL}
      />

      {/* 위쪽에서 스며드는 빛 — 화면을 밝고 맑게 잡아 준다 */}
      <LinearGradient
        colors={[colors.backdropLight, 'rgba(255,255,255,0)']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.topLight}
      />

      {/* 아래로 갈수록 짙어지는 그늘 — 유리에 깊이를 준다 */}
      <LinearGradient
        colors={['rgba(0,0,0,0)', colors.backdropShade]}
        start={{ x: 0.5, y: 0.5 }}
        end={{ x: 0.5, y: 1 }}
        style={SURFACE_FILL}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  innerGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '46%',
  },
  topRim: {
    position: 'absolute',
    top: 0,
    left: 10,
    right: 10,
    height: 1,
    borderRadius: 1,
    opacity: Platform.OS === 'android' ? 0.7 : 0.95,
  },
  leftRim: {
    position: 'absolute',
    top: 12,
    bottom: 16,
    left: 0,
    width: 1,
    borderRadius: 1,
  },
  bottomRim: {
    position: 'absolute',
    bottom: 0,
    left: 14,
    right: 14,
    height: 1,
    borderRadius: 1,
    opacity: 0.8,
  },
  topLight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 340,
  },
  orb: {
    position: 'absolute',
    borderRadius: 999,
  },
  orbTopRight: {
    width: 360,
    height: 360,
    top: -130,
    right: -110,
  },
  orbLeft: {
    width: 380,
    height: 380,
    top: 150,
    left: -190,
  },
  orbBottom: {
    width: 440,
    height: 440,
    bottom: -210,
    right: -150,
  },
  lightSweep: {
    position: 'absolute',
    top: 210,
    left: -80,
    right: -80,
    height: 150,
    transform: [{ rotate: '-14deg' }],
    opacity: 0.9,
  },
});

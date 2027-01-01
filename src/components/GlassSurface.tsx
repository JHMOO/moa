import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '../theme';

/**
 * Liquid Glass 사용 여부.
 * 2027-01-01 사용자 결정: 모아 디자인과 어울리지 않아 끈다 (불투명 면으로 그린다).
 * 다시 켜려면 USE_LIQUID_GLASS 만 true 로 바꾸면 된다.
 */
const USE_LIQUID_GLASS = false;
export const GLASS_AVAILABLE =
  USE_LIQUID_GLASS && Platform.OS === 'ios' && isLiquidGlassAvailable();

interface GlassSurfaceProps {
  style?: StyleProp<ViewStyle>;
  /** 눌렀을 때 유리가 반응하는 버튼용 (isInteractive) */
  interactive?: boolean;
  /** 색이 스며든 강조 유리 (예: + 버튼) */
  tint?: string;
  children?: ReactNode;
}

/**
 * 컨트롤 층(탭바·툴바 버튼·+ 버튼)이 한 가지 재질로 보이도록 모은 Liquid Glass 면.
 * HIG: Liquid Glass 는 컨트롤·내비게이션에만, 콘텐츠(카드)는 불투명 면을 쓴다.
 * iOS 26 미만·안드로이드·뉴모피즘 테마에서는 같은 자리의 반투명 면으로 대신한다.
 */
export function GlassSurface({ style, interactive = false, tint, children }: GlassSurfaceProps) {
  const { colors, isDark, neu } = useTheme();

  if (GLASS_AVAILABLE && !neu) {
    return (
      <GlassView
        glassEffectStyle="regular"
        colorScheme={isDark ? 'dark' : 'light'}
        isInteractive={interactive}
        tintColor={tint}
        style={[styles.clip, style]}
      >
        {children}
      </GlassView>
    );
  }

  return (
    <View
      style={[
        styles.clip,
        {
          backgroundColor: tint ?? (isDark ? 'rgba(44,44,46,0.92)' : 'rgba(255,255,255,0.94)'),
          borderColor: colors.separator,
          borderWidth: tint ? 0 : StyleSheet.hairlineWidth,
        },
        style,
        neu && !tint && { ...neu.raised, borderWidth: 0 },
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: 'hidden',
  },
});

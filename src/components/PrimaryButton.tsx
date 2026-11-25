import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '../theme';
import { SURFACE_FILL } from './Glass';

/**
 * 레퍼런스의 "보내기" 버튼처럼 부드러운 블루 그라디언트(#5A96FF → #2E6FF2)를
 * 채운 주요 CTA. 위쪽에 은은한 하이라이트 한 줄을 얹어 유리 버튼처럼 보이게 한다.
 */
export function TintSurface({
  children,
  radius = 16,
  style,
}: {
  children?: ReactNode;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();

  return (
    <View style={[{ borderRadius: radius, overflow: 'hidden' }, style]}>
      <LinearGradient
        colors={colors.tintGradient}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.85, y: 1 }}
        style={SURFACE_FILL}
        pointerEvents="none"
      />
      {/* 위쪽 하이라이트 — 버튼 윗면이 빛을 받는 느낌 */}
      <LinearGradient
        colors={['rgba(255,255,255,0.30)', 'rgba(255,255,255,0)']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.topSheen}
        pointerEvents="none"
      />
      <View
        pointerEvents="none"
        style={[
          SURFACE_FILL,
          {
            borderRadius: radius,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: 'rgba(255,255,255,0.34)',
          },
        ]}
      />
      {children}
    </View>
  );
}

interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** 버튼 높이 (기본 50) */
  height?: number;
  radius?: number;
  /** 라벨 앞에 붙는 작은 기호 (예: ＋) */
  leading?: string;
  style?: StyleProp<ViewStyle>;
  labelStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}

export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  height = 50,
  radius = 16,
  leading,
  style,
  labelStyle,
  accessibilityLabel,
}: PrimaryButtonProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        {
          height,
          borderRadius: radius,
          opacity: pressed ? 0.9 : 1,
        },
        disabled
          ? { backgroundColor: colors.track, justifyContent: 'center' }
          : {
              justifyContent: 'center',
              shadowColor: colors.tintShadow,
              shadowOpacity: 1,
              shadowRadius: 12,
              shadowOffset: { width: 0, height: 6 },
              elevation: 5,
            },
        style,
      ]}
    >
      {disabled ? null : (
        <TintSurface radius={radius} style={StyleSheet.absoluteFill}>
          <View />
        </TintSurface>
      )}
      <View style={styles.labelRow}>
        {leading ? (
          <Text
            style={[
              styles.leading,
              { color: disabled ? colors.tertiaryLabel : colors.onTint },
            ]}
          >
            {leading}
          </Text>
        ) : null}
        <Text
          style={[
            styles.label,
            { color: disabled ? colors.tertiaryLabel : colors.onTint },
            labelStyle,
          ]}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

/** 보조 버튼 — 맑은 아이스/화이트 글래스 + 얇은 테두리 (레퍼런스의 "채우기") */
export function GlassButton({
  label,
  onPress,
  height = 34,
  radius = 12,
  style,
  labelStyle,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
  labelStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        styles.glassButton,
        {
          height,
          borderRadius: radius,
          backgroundColor: pressed ? colors.tintSoft : colors.glassFillStrong,
          borderColor: colors.glassBorder,
        },
        style,
      ]}
    >
      <Text style={[styles.glassLabel, { color: colors.label }, labelStyle]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  topSheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '58%',
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 12,
  },
  leading: {
    fontSize: 15,
    fontWeight: '800',
  },
  label: {
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  glassButton: {
    paddingHorizontal: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glassLabel: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
});

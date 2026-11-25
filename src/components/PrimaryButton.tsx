import {
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { RADIUS, useTheme } from '../theme';

interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** 버튼 높이 (기본 52) */
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
  labelStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}

/**
 * 주요 CTA — 검정(다크에서는 흰색) 채움 버튼.
 * 화면에서 유일하게 진한 면이 되도록 그림자·그라디언트를 두지 않는다.
 */
export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  height = 52,
  radius = RADIUS.card,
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
        styles.primary,
        {
          height,
          borderRadius: radius,
          backgroundColor: disabled ? colors.fill : colors.label,
          opacity: pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      <Text
        style={[
          styles.label,
          { color: disabled ? colors.tertiaryLabel : colors.background },
          labelStyle,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  primary: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  label: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
});

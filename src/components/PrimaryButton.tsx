import { memo } from 'react';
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
  /** 누를 수 없게 잠글 때만 쓴다 (기본은 항상 누를 수 있고, 눌렀을 때 안내를 보여 준다) */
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
 *
 * 글자는 가로·세로 모두 정확히 가운데에 놓는다:
 *  - 컨테이너 `alignItems/justifyContent: 'center'`
 *  - 라벨 `textAlign: 'center'` + 글자 크기에 맞춘 `lineHeight`
 *    (lineHeight를 주지 않으면 iOS에서 글꼴의 줄 상자 때문에 1px 정도 위로 떠 보인다)
 */
export const PrimaryButton = memo(function PrimaryButton({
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
          // 눌렀다는 것이 바로 보이도록 (저장이 안 된 것처럼 느껴지지 않게)
          opacity: disabled ? 1 : pressed ? 0.82 : 1,
          transform: [{ scale: pressed && !disabled ? 0.985 : 1 }],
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
});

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
    lineHeight: 21,
    textAlign: 'center',
    alignSelf: 'center',
  },
});

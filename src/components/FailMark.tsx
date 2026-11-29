import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../theme';

/** 하루 목표 실패 표시 — 체크 원 자리에 놓는 빨간 ✕ 원 */
export function FailMark({ size = 22 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityLabel="목표 실패"
      style={[
        styles.circle,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.danger },
      ]}
    >
      <Text style={[styles.glyph, { fontSize: size * 0.5, lineHeight: size * 0.62 }]}>✕</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
  glyph: { color: '#FFFFFF', fontWeight: '800', textAlign: 'center' },
});

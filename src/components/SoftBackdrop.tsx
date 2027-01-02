import { StyleSheet, View } from 'react-native';

/**
 * 아래 시트 뒤의 어둠 — 화면 전체를 한 가지 농도로 고르게 덮는다. (그라데이션 없음)
 *
 * 움직임(서서히 나타나고 사라지는 투명도)은 부르는 쪽이 감싼 Animated.View 나 Modal 의 fade 로 준다
 * — 이 뷰는 가만히 있고, 시트만 따로 올라온다.
 */
export function SoftBackdrop({ isDark }: { isDark: boolean }) {
  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: isDark ? 'rgba(0,0,0,0.5)' : 'rgba(0,0,0,0.35)' },
      ]}
    />
  );
}

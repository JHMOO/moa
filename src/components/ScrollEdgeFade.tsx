import { StyleSheet, View } from 'react-native';

import { TAB_BAR_HEIGHT, tabBarBottom, useTheme } from '../theme';

const STEPS = 14;

/**
 * 화면 아래 스크롤 가장자리 효과 (HIG scroll edge effect).
 * 탭바 뒤로 지나가는 카드·점이 탭 글자와 겹쳐 읽기 어렵지 않도록
 * 배경색으로 아래쪽을 점점 덮는다. (그라데이션 라이브러리 없이 얇은 띠를 겹친다)
 */
export function ScrollEdgeFade({ bottomInset }: { bottomInset: number }) {
  const { colors } = useTheme();
  const height = tabBarBottom(bottomInset) + TAB_BAR_HEIGHT + 28;
  const step = height / STEPS;
  return (
    <View pointerEvents="none" style={[styles.wrap, { height }]}>
      {Array.from({ length: STEPS }, (_, index) => {
        // 위(0)는 투명, 아래로 갈수록 진하게 — 부드러운 곡선
        const t = (index + 1) / STEPS;
        const opacity = Math.min(0.92, t * t * 1.1);
        return (
          <View
            key={index}
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: index * step,
              height: step + 1,
              backgroundColor: colors.background,
              opacity,
            }}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
});

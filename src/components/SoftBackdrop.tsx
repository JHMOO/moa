import { StyleSheet, View } from 'react-native';

/**
 * 아래 시트 뒤의 부드러운 어둠 — 위는 옅고 시트 쪽(아래)으로 갈수록 진하다.
 * 그라데이션 라이브러리 없이, 화면 전체를 덮는 옅은 바탕 위에 아래로 갈수록 시작점이 내려가는
 * 아주 옅은 띠를 여러 장 겹친다. 한 장의 농도 차이가 1~2%라 경계가 보이지 않는다.
 *
 * 움직임(나타나고 사라지는 투명도)은 부르는 쪽이 감싼 Animated.View 로 준다 — 이 뷰는 가만히 있다.
 */
const BANDS = 24;
/** 띠가 시작하는 높이 (위에서부터, 0~1) — 그 위는 바탕 농도만 */
const BAND_START = 0.2;

interface SoftBackdropProps {
  isDark: boolean;
}

export function SoftBackdrop({ isDark }: SoftBackdropProps) {
  const base = isDark ? 0.34 : 0.1;
  const extra = isDark ? 0.3 : 0.26;
  const rgb = isDark ? '0,0,0' : '17,17,17';
  const step = extra / BANDS;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(${rgb},${base})` }]} />
      {Array.from({ length: BANDS }, (_, index) => {
        // 시작점이 아래로 갈수록 촘촘하다 — 겹친 장 수가 아래쪽에서 빨리 늘어 시트 쪽이 더 진하다
        const t = index / BANDS;
        const top = (BAND_START + (1 - BAND_START) * (1 - (1 - t) * (1 - t))) * 100;
        return (
          <View
            key={index}
            style={[
              styles.band,
              { top: `${top}%`, backgroundColor: `rgba(${rgb},${step.toFixed(4)})` },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  band: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});

import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { SURFACE_FILL } from './Glass';

interface ProgressBarProps {
  /** 0~1 */
  ratio: number;
  color: string;
  trackColor: string;
  height?: number;
  /** 트랙 테두리 (유리 위에서도 경계가 보이게) */
  borderColor?: string;
  /** 채움을 그라디언트로 (주요 진행바는 블루 그라디언트) */
  gradient?: readonly [string, string];
}

/** 얇은 iOS 스타일 진행바 — 유리 카드 위에서도 경계가 보이도록 테두리를 준다 */
export function ProgressBar({
  ratio,
  color,
  trackColor,
  height = 7,
  borderColor,
  gradient,
}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  const shape = { height: '100%', borderRadius: height / 2 };

  return (
    <View
      style={[
        styles.track,
        {
          height,
          backgroundColor: trackColor,
          borderRadius: height / 2,
          borderWidth: borderColor ? StyleSheet.hairlineWidth * 1.5 : 0,
          borderColor,
        },
      ]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
    >
      <View
        style={[
          shape,
          { width: `${clamped * 100}%`, backgroundColor: gradient ? 'transparent' : color },
        ]}
      >
        {gradient ? (
          <LinearGradient
            colors={gradient}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={[
              SURFACE_FILL,
              { borderRadius: height / 2 },
            ]}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
  },
});

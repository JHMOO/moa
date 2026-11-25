import { StyleSheet, View } from 'react-native';

interface ProgressBarProps {
  /** 0~1 */
  ratio: number;
  color: string;
  trackColor: string;
  height?: number;
  /** 트랙 테두리 (유리 위에서도 경계가 보이게) */
  borderColor?: string;
}

/** 얇은 iOS 스타일 진행바 — 유리 카드 위에서도 경계가 보이도록 테두리를 준다 */
export function ProgressBar({
  ratio,
  color,
  trackColor,
  height = 7,
  borderColor,
}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));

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
        style={{
          width: `${clamped * 100}%`,
          height: '100%',
          borderRadius: height / 2,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
  },
});

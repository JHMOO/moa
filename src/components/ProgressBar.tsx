import { StyleSheet, View } from 'react-native';

interface ProgressBarProps {
  /** 0~1 */
  ratio: number;
  color: string;
  trackColor: string;
  height?: number;
}

/** 얇은 iOS 스타일 진행바 */
export function ProgressBar({
  ratio,
  color,
  trackColor,
  height = 8,
}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  return (
    <View
      style={[styles.track, { height, backgroundColor: trackColor }]}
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
    borderRadius: 999,
    overflow: 'hidden',
  },
});

import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

interface RingProgressProps {
  /** 바깥 지름 */
  size: number;
  /** 링 두께 */
  stroke: number;
  /** 0~1 — 12시 방향에서 시계 방향으로 채운다 */
  progress: number;
  /** 채운 부분 색 */
  color: string;
  /** 빈 부분 색 */
  trackColor: string;
  /** 링 가운데에 얹을 글자 (예: `46%`) */
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * 플랫 원형 진행 링 — react-native-svg 없이 View 만으로 그린다.
 *
 * 반원(U자) 테두리 조각 하나를 원의 중심으로 회전시키며, 오른쪽 반·왼쪽 반
 * 클리핑 상자로 잘라 12시 방향에서 시계 방향으로 차오르는 호를 만든다.
 *  - 0°~180°는 오른쪽 반 상자에서, 180°~360°는 왼쪽 반 상자에서 보인다.
 *  - 조각의 회전각 = 지금 각도 − 270° (U자 조각의 호 중심이 6시 방향이라서).
 * 그라데이션·그림자 없이 단색 호와 트랙만 쓴다 (Apple HIG 활동 링 스타일).
 */
export function RingProgress({
  size,
  stroke,
  progress,
  color,
  trackColor,
  children,
  style,
}: RingProgressProps) {
  const p = Math.max(0, Math.min(1, progress));
  const angle = p * 360;
  const radius = size / 2;
  const full = p >= 0.999;
  const empty = p <= 0.001;

  return (
    <View style={[{ width: size, height: size }, style]}>
      {/* 빈 트랙 */}
      <View
        style={[
          styles.absolute,
          {
            width: size,
            height: size,
            borderRadius: radius,
            borderWidth: stroke,
            borderColor: full ? color : trackColor,
          },
        ]}
      />
      {empty || full ? null : (
        <>
          {/* 0°~180°: 오른쪽 반 */}
          <View style={[styles.half, { left: radius, width: radius, height: size }]}>
            <ArcPiece
              size={size}
              stroke={stroke}
              color={color}
              left={-radius}
              rotate={Math.min(angle, 180) - 270}
            />
          </View>
          {/* 180°~360°: 왼쪽 반 */}
          <View style={[styles.half, { left: 0, width: radius, height: size }]}>
            <ArcPiece
              size={size}
              stroke={stroke}
              color={color}
              left={0}
              rotate={Math.max(angle, 180) - 270}
            />
          </View>
        </>
      )}
      {children ? (
        <View style={[styles.absolute, styles.center]} pointerEvents="none">
          {children}
        </View>
      ) : null}
    </View>
  );
}

/** 아래 반원(U자) 테두리 조각 — 원의 중심을 축으로 회전한다 */
function ArcPiece({
  size,
  stroke,
  color,
  left,
  rotate,
}: {
  size: number;
  stroke: number;
  color: string;
  /** 클리핑 상자 안에서 원 중심이 오도록 조각을 옮기는 값 */
  left: number;
  rotate: number;
}) {
  const radius = size / 2;
  return (
    <View
      style={[
        styles.absolute,
        { left, top: 0, width: size, height: size, transform: [{ rotate: `${rotate}deg` }] },
      ]}
    >
      <View
        style={{
          position: 'absolute',
          left: 0,
          top: radius,
          width: size,
          height: radius,
          borderBottomLeftRadius: radius,
          borderBottomRightRadius: radius,
          borderWidth: stroke,
          borderTopWidth: 0,
          borderColor: color,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  absolute: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  half: {
    position: 'absolute',
    top: 0,
    overflow: 'hidden',
  },
  center: {
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

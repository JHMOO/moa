import { StyleSheet, Text, View } from 'react-native';

import { withAlpha } from '../constants/emojiPalette';
import { useTheme } from '../theme';

export interface BarDatum {
  key: string;
  /** 막대 아래 이름 (`월`, `1월`) */
  label: string;
  /** 이름 아래 작은 숫자 (`28`) — 요일별 차트에서만 */
  sub?: string;
  /** 0~1 */
  ratio: number;
  /** 오늘(이번 달) — 이름을 강조하고 점을 붙인다 */
  highlight?: boolean;
  /** 아직 오지 않은 날 — 흐리게 */
  dim?: boolean;
  /** 0이어도 빈 트랙 기둥을 보여 준다 (연간 12개월) */
  track?: boolean;
}

interface BarChartProps {
  bars: BarDatum[];
  /** 차트 영역 높이 */
  height?: number;
  /** 막대 굵기 */
  barWidth?: number;
  /** 0% / 50% / 100% 보조선 이름을 왼쪽·오른쪽 중 어디에 둘지 */
  axisSide?: 'left' | 'right';
  /** 막대 아래 이름 글자 크기 — 12개월 차트처럼 칸이 좁을 때 줄인다 */
  labelSize?: number;
  /** 보조선 이름 열의 폭 */
  axisWidth?: number;
}

const TICKS = ['100%', '50%', '0%'] as const;

/**
 * 플랫 세로 막대 차트 — Apple 스크린 타임·건강 앱 스타일.
 * 0% / 50% / 100% 얇은 점선 보조선 위에 단색 막대만 세운다.
 * 그라데이션·그림자·둥근 장식 없음.
 */
export function BarChart({
  bars,
  height = 116,
  barWidth = 18,
  axisSide = 'right',
  labelSize = 11,
  axisWidth = 36,
}: BarChartProps) {
  const { colors } = useTheme();
  const axis = (
    <View style={{ width: axisWidth, height }}>
      {TICKS.map((tick, index) => (
        <Text
          key={tick}
          allowFontScaling={false}
          style={[
            styles.tick,
            {
              color: colors.tertiaryLabel,
              top: (height * index) / 2 - 7,
              textAlign: axisSide === 'right' ? 'right' : 'left',
            },
          ]}
        >
          {tick}
        </Text>
      ))}
    </View>
  );

  return (
    <View style={styles.row}>
      {axisSide === 'left' ? axis : <View style={{ width: 2 }} />}
      <View style={styles.plotWrap}>
        <View style={{ height }}>
          {[0, 1, 2].map((index) => (
            <View
              key={index}
              pointerEvents="none"
              style={[
                styles.gridLine,
                {
                  top: Math.round((height * index) / 2),
                  borderTopColor: colors.separator,
                },
              ]}
            />
          ))}
          <View style={[styles.bars, { height }]}>
            {bars.map((bar) => {
              const ratio = Math.max(0, Math.min(1, bar.ratio));
              const showTrack = bar.track === true;
              return (
                <View key={bar.key} style={styles.barCell}>
                  {ratio > 0 || showTrack ? (
                    <View
                      style={{
                        width: barWidth,
                        height,
                        borderRadius: Math.min(6, barWidth / 2),
                        backgroundColor: showTrack ? colors.track : 'transparent',
                        overflow: 'hidden',
                        justifyContent: 'flex-end',
                      }}
                    >
                      {ratio > 0 ? (
                        <View
                          style={{
                            height: Math.max(ratio * height, 4),
                            borderRadius: Math.min(6, barWidth / 2),
                            backgroundColor: bar.dim ? withAlpha(colors.tint, 0.4) : colors.tint,
                          }}
                        />
                      ) : null}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        </View>

        <View style={styles.labels}>
          {bars.map((bar) => (
            <View key={bar.key} style={styles.labelCell}>
              <Text
                allowFontScaling={false}
                numberOfLines={1}
                style={[
                  styles.label,
                  {
                    fontSize: labelSize,
                    lineHeight: labelSize + 3,
                    color: bar.highlight
                      ? colors.tint
                      : bar.dim
                        ? colors.tertiaryLabel
                        : colors.secondaryLabel,
                    fontWeight: bar.highlight ? '700' : '500',
                  },
                ]}
              >
                {bar.label}
              </Text>
              {bar.sub ? (
                <Text
                  allowFontScaling={false}
                  numberOfLines={1}
                  style={[
                    styles.sub,
                    {
                      fontSize: labelSize,
                      lineHeight: labelSize + 3,
                      color: bar.highlight
                        ? colors.tint
                        : bar.dim
                          ? colors.tertiaryLabel
                          : colors.secondaryLabel,
                      fontWeight: bar.highlight ? '700' : '500',
                    },
                  ]}
                >
                  {bar.sub}
                </Text>
              ) : null}
              {bar.highlight ? (
                <View style={[styles.dot, { backgroundColor: colors.tint }]} />
              ) : null}
            </View>
          ))}
        </View>
      </View>
      {axisSide === 'right' ? axis : <View style={{ width: 2 }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  plotWrap: {
    flex: 1,
  },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderStyle: 'dashed',
  },
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  barCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  labels: {
    flexDirection: 'row',
    marginTop: 6,
  },
  labelCell: {
    flex: 1,
    alignItems: 'center',
  },
  label: {
    letterSpacing: -0.2,
  },
  sub: {
    fontVariant: ['tabular-nums'],
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginTop: 3,
  },
  tick: {
    position: 'absolute',
    left: 0,
    right: 0,
    fontSize: 10.5,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
});

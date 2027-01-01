import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../theme';

interface ScreenHeaderProps {
  /** 제목 위 작은 회색 줄 (날짜 범위·동기화 시각). 없어도 자리는 비워 둔다 */
  eyebrow?: ReactNode;
  title: string;
  /** 제목 바로 옆 (예: '오늘로') */
  titleAccessory?: ReactNode;
  /** 오른쪽 툴바 버튼들 — 제목 줄 세로 가운데 */
  right?: ReactNode;
}

/** 네 탭이 모두 같은 자리·같은 크기로 쓰는 큰 제목 머리글 */
export const EYEBROW_HEIGHT = 22;
export const TITLE_ROW_HEIGHT = 48;

/**
 * 큰 제목 머리글 (iOS Large Title).
 * 탭을 옮겨도 날짜 줄·제목·오른쪽 버튼이 같은 높이·같은 크기에 오도록
 * 루틴·달성률·위젯·설정 화면이 모두 이 컴포넌트를 쓴다.
 */
export function ScreenHeader({ eyebrow, title, titleAccessory, right }: ScreenHeaderProps) {
  const { colors } = useTheme();
  return (
    <View>
      <View style={styles.eyebrowRow}>
        {typeof eyebrow === 'string' ? (
          <Text numberOfLines={1} style={[styles.eyebrow, { color: colors.secondaryLabel }]}>
            {eyebrow}
          </Text>
        ) : (
          eyebrow
        )}
      </View>
      <View style={styles.titleRow}>
        <View style={styles.titleLeft}>
          <Text
            numberOfLines={1}
            accessibilityRole="header"
            style={[styles.title, { color: colors.label }]}
          >
            {title}
          </Text>
          {titleAccessory}
        </View>
        {right ? <View style={styles.right}>{right}</View> : null}
      </View>
    </View>
  );
}

/** 제목 위 작은 줄 글자 — 직접 그리는 눌리는 날짜 줄도 같은 모양을 쓴다 */
export const eyebrowTextStyle = {
  fontSize: 13,
  fontWeight: '600' as const,
  letterSpacing: -0.1,
};

const styles = StyleSheet.create({
  eyebrowRow: {
    height: EYEBROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  eyebrow: eyebrowTextStyle,
  titleRow: {
    height: TITLE_ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  titleLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -1,
    lineHeight: 41,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});

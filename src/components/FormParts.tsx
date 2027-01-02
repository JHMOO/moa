import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { FORM_CARD_RADIUS, SPACE, useTheme } from '../theme';

/**
 * 폼 화면(루틴 추가/수정 · 설정)이 함께 쓰는 조각 — 여백은 전부 theme 의 SPACE 만 쓴다.
 *
 *   섹션 제목(20pt) —10— 카드 —26— 다음 섹션 제목
 *   카드 안 16 · 목록 한 줄 52(두 줄 64) · 구분선 양쪽 16 들임 · 라벨 —8— 컨트롤 · 묶음 —16·선·16— 묶음
 */

/** 섹션 하나 — 제목(+ 오른쪽 요약) 과 그 아래 카드들. 첫 섹션은 머리글 바로 아래 간격 */
export function FormSection({
  title,
  right,
  rightColor,
  first = false,
  children,
}: {
  title?: string;
  right?: string | null;
  rightColor?: string;
  first?: boolean;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={first ? styles.sectionFirst : styles.section}>
      {title ? (
        <View style={styles.sectionHeader}>
          <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.label }]}>
            {title}
          </Text>
          {right ? (
            <Text
              numberOfLines={1}
              style={[styles.sectionRight, { color: rightColor ?? colors.secondaryLabel }]}
            >
              {right}
            </Text>
          ) : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** 흰(다크는 한 톤 밝은) 카드 — padded 면 안쪽 16 */
export function FormCard({
  children,
  padded = false,
  style,
}: {
  children: ReactNode;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.card, padded && styles.cardPadded, { backgroundColor: colors.surface }, style]}
    >
      {children}
    </View>
  );
}

/** 작은 회색 라벨 — 아래 컨트롤과 8 */
export function FieldLabel({ children, right }: { children: ReactNode; right?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.fieldLabelRow}>
      <Text style={[styles.fieldLabel, { color: colors.secondaryLabel }]}>{children}</Text>
      {right}
    </View>
  );
}

/** 한 카드 안 컨트롤 묶음 사이 — 위아래 16 + 헤어라인 (padded 카드 안에서 쓴다) */
export function GroupSeparator() {
  const { colors } = useTheme();
  return <View style={[styles.groupSeparator, { backgroundColor: colors.separator }]} />;
}

/** 목록 줄 사이 — 양쪽 16 들인 헤어라인 */
export function RowSeparator() {
  const { colors } = useTheme();
  return <View style={[styles.rowSeparator, { backgroundColor: colors.separator }]} />;
}

/** 작은 도움말 줄 */
export function FormHint({ children, color }: { children: ReactNode; color?: string }) {
  const { colors } = useTheme();
  return <Text style={[styles.hint, { color: color ?? colors.tertiaryLabel }]}>{children}</Text>;
}

/** 목록 한 줄 — 왼쪽(아이콘) · 제목(+ 설명) · 오른쪽(값·스위치·›) */
export function FormRow({
  title,
  subtitle,
  subtitleColor,
  left,
  value,
  right,
  chevron = false,
  onPress,
  accessibilityLabel,
}: {
  title: string;
  subtitle?: string | null;
  subtitleColor?: string;
  left?: ReactNode;
  value?: string | null;
  right?: ReactNode;
  chevron?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const body = (
    <>
      {left}
      <View style={styles.rowText}>
        <Text numberOfLines={1} style={[styles.rowTitle, { color: colors.label }]}>
          {title}
        </Text>
        {subtitle ? (
          <Text
            numberOfLines={1}
            style={[styles.rowSubtitle, { color: subtitleColor ?? colors.secondaryLabel }]}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text numberOfLines={1} style={[styles.rowValue, { color: colors.secondaryLabel }]}>
          {value}
        </Text>
      ) : null}
      {right ? <View style={styles.rowAccessory}>{right}</View> : null}
      {chevron ? (
        <Ionicons
          name="chevron-forward"
          size={16}
          color={colors.tertiaryLabel}
          style={styles.rowAccessory}
        />
      ) : null}
    </>
  );
  const rowStyle = [styles.row, { minHeight: subtitle ? SPACE.rowTall : SPACE.row }];
  if (!onPress) return <View style={rowStyle}>{body}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? [title, subtitle, value].filter(Boolean).join(', ')}
      style={({ pressed }) => [...rowStyle, { opacity: pressed ? 0.6 : 1 }]}
    >
      {body}
    </Pressable>
  );
}

/**
 * 폼 스위치 — 켜지면 시스템 그린 (iOS 설정과 같다).
 * RN 의 iOS Switch 는 기본 스타일에 `alignSelf: 'flex-start'` 를 넣어 줄 맨 위에 붙는다 —
 * `alignSelf: 'center'` 로 덮어 목록 줄 가운데에 둔다. 크기는 UISwitch 가 스스로 잰다(31pt, iOS 26 은 28pt).
 */
export function FormSwitch({
  value,
  onValueChange,
  disabled,
  accessibilityLabel,
}: {
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      trackColor={{ true: colors.success, false: colors.fill }}
      ios_backgroundColor={colors.fill}
      style={styles.switch}
    />
  );
}

export const formStyles = StyleSheet.create({
  /** 카드 안 가로 여백만 (목록 줄 아래 펼쳐지는 칸) */
  insetX: { paddingHorizontal: SPACE.cardInset },
  /** 펼쳐진 칸의 아래 여백 */
  insetBottom: { paddingBottom: SPACE.cardInset },
});

const styles = StyleSheet.create({
  section: { marginTop: SPACE.sectionGap },
  sectionFirst: { marginTop: SPACE.headerToContent },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: SPACE.gap,
    paddingHorizontal: 2,
    marginBottom: SPACE.titleToCard,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.5,
    lineHeight: 26,
  },
  sectionRight: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '500',
    letterSpacing: -0.2,
  },
  card: {
    borderRadius: FORM_CARD_RADIUS,
    overflow: 'hidden',
  },
  cardPadded: {
    padding: SPACE.cardInset,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACE.labelToControl,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: -0.1,
    lineHeight: 16,
  },
  groupSeparator: {
    height: StyleSheet.hairlineWidth,
    marginVertical: SPACE.group,
  },
  rowSeparator: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: SPACE.cardInset,
  },
  hint: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 17,
    letterSpacing: -0.1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.gap,
    paddingHorizontal: SPACE.cardInset,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  /** 오른쪽 값·스위치·› — 줄 높이와 상관없이 세로 가운데 */
  rowAccessory: {
    alignSelf: 'center',
    flexShrink: 0,
  },
  switch: {
    alignSelf: 'center',
  },
  rowTitle: {
    fontSize: 15.5,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  rowSubtitle: {
    fontSize: 12.5,
    fontWeight: '500',
    letterSpacing: -0.1,
  },
  rowValue: {
    flexShrink: 1,
    maxWidth: '50%',
    fontSize: 14.5,
    letterSpacing: -0.2,
  },
});

import { useEffect, useRef, type ReactNode } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FORM_CARD_RADIUS, SPACE, useTheme } from '../theme';
import { SoftBackdrop } from './SoftBackdrop';

/**
 * 아래에서 올라오는 작은 시트 — 제목 + 오른쪽 '완료'.
 * 기록 시트(RecordSheet)와 같은 움직임: 고른 어둠이 제자리에서 서서히 나타나고(250ms) 사라지며(200ms),
 * 시트만 아래에서 올라온다. 바깥을 눌러도 '완료'와 같다 (onClose 는 닫힘이 끝난 뒤 한 번).
 * 부르는 쪽이 열 때 마운트하고, onClose 에서 내린다.
 */
export function BottomSheet({
  title,
  doneLabel = '완료',
  onClose,
  children,
}: {
  title: string;
  doneLabel?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const fade = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(Dimensions.get('window').height)).current;
  const closingRef = useRef(false);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 250,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(slide, {
        toValue: 0,
        duration: 320,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [fade, slide]);

  const dismiss = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 0,
        duration: 200,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(slide, {
        toValue: Dimensions.get('window').height,
        duration: 240,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => onClose());
  };

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={dismiss}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: fade }]}>
        <SoftBackdrop isDark={isDark} />
      </Animated.View>
      <Pressable style={StyleSheet.absoluteFill} onPress={dismiss} accessibilityLabel="닫기" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        pointerEvents="box-none"
      >
        <Animated.View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              paddingBottom: insets.bottom + SPACE.cardInset,
              maxHeight: Dimensions.get('window').height * 0.85,
              transform: [{ translateY: slide }],
            },
          ]}
        >
          <View style={[styles.grabber, { backgroundColor: colors.hairline }]} />
          <View style={styles.header}>
            <Text numberOfLines={1} style={[styles.title, { color: colors.label }]}>
              {title}
            </Text>
            <Pressable onPress={dismiss} hitSlop={12} accessibilityRole="button">
              <Text style={[styles.done, { color: colors.tint }]}>{doneLabel}</Text>
            </Pressable>
          </View>
          <ScrollView
            bounces={false}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: FORM_CARD_RADIUS + 8,
    borderTopRightRadius: FORM_CARD_RADIUS + 8,
    paddingHorizontal: SPACE.screen,
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: 3,
    marginTop: SPACE.labelToControl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.gap,
    paddingTop: SPACE.gap,
    paddingBottom: SPACE.group,
  },
  title: {
    flexShrink: 1,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  done: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
});

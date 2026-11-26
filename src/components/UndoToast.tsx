import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text } from 'react-native';

import { SCREEN_PADDING, useTheme } from '../theme';

interface UndoToastProps {
  /** 보여 줄 문구 — null 이면 숨김 */
  message: string | null;
  /** 아래에서 띄울 거리 (탭바·+ 버튼 위) */
  bottom: number;
  onUndo: () => void;
}

/** 지운 직후 몇 초 동안 뜨는 '실행 취소' 띠 */
export function UndoToast({ message, bottom, onUndo }: UndoToastProps) {
  const { colors } = useTheme();
  const opacity = useRef(new Animated.Value(0)).current;
  const lastMessage = useRef(message);
  if (message) lastMessage.current = message;

  useEffect(() => {
    Animated.timing(opacity, {
      toValue: message ? 1 : 0,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [message, opacity]);

  return (
    <Animated.View
      pointerEvents={message ? 'box-none' : 'none'}
      style={[
        styles.wrap,
        {
          bottom,
          opacity,
          transform: [
            { translateY: opacity.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) },
          ],
        },
      ]}
    >
      <Pressable style={[styles.toast, { backgroundColor: colors.label }]} onPress={onUndo}>
        <Text style={[styles.text, { color: colors.background }]} numberOfLines={1}>
          {lastMessage.current}
        </Text>
        <Text style={[styles.action, { color: colors.tint }]}>실행 취소</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: SCREEN_PADDING,
    right: SCREEN_PADDING,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    paddingHorizontal: 18,
    height: 50,
    gap: 12,
    shadowColor: '#000000',
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  text: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  action: {
    fontSize: 14,
    fontWeight: '700',
  },
});

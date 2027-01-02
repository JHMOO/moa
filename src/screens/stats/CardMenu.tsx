import { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HAIRLINE, useTheme } from '../../theme';
import type { CardMenuRequest } from './DashboardCards';

export type CardMenuAction = 'share' | 'save' | 'open';

const MENU_WIDTH = 250;
const ITEM_HEIGHT = 48;
const ITEMS: ReadonlyArray<{
  key: CardMenuAction;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
}> = [
  { key: 'share', label: '이 카드 공유', icon: 'share-outline' },
  { key: 'save', label: '이미지로 저장', icon: 'download-outline' },
  { key: 'open', label: '자세히 보기', icon: 'chevron-forward' },
];

/**
 * 카드 길게 누르기 메뉴 — 뒤를 어둡게 덮고, 누른 카드를 제자리에서 살짝 들어 올린 뒤
 * 아래(자리가 없으면 위)에 메뉴를 띄운다. 애니메이션은 모두 네이티브 구동.
 */
export function CardMenu({
  request,
  onAction,
  onClose,
}: {
  request: CardMenuRequest | null;
  onAction: (action: CardMenuAction, request: CardMenuRequest) => void;
  onClose: () => void;
}) {
  const { colors, isDark } = useTheme();
  const { height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const appear = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!request) return;
    appear.setValue(0);
    Animated.timing(appear, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [request, appear]);

  if (!request) return null;
  const { rect } = request;
  const menuHeight = ITEM_HEIGHT * ITEMS.length;
  const bottomLimit = screenHeight - insets.bottom - 24;
  let menuTop = rect.y + rect.height + 10;
  if (menuTop + menuHeight > bottomLimit) {
    const above = rect.y - 10 - menuHeight;
    menuTop = above >= insets.top + 12 ? above : bottomLimit - menuHeight;
  }
  const menuLeft = Math.max(16, rect.x + rect.width - MENU_WIDTH);

  const close = () => {
    Animated.timing(appear, {
      toValue: 0,
      duration: 160,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => onClose());
  };

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={close}>
      <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="메뉴 닫기">
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: '#000000',
              opacity: appear.interpolate({
                inputRange: [0, 1],
                outputRange: [0, isDark ? 0.62 : 0.38],
              }),
            },
          ]}
        />
      </Pressable>
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: rect.x,
          top: rect.y,
          width: rect.width,
          shadowColor: '#000000',
          shadowOpacity: 0.28,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 10 },
          transform: [
            { scale: appear.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }) },
          ],
        }}
      >
        {request.node}
      </Animated.View>
      <Animated.View
        style={[
          styles.menu,
          {
            top: menuTop,
            left: menuLeft,
            backgroundColor: colors.surface,
            opacity: appear,
            transform: [
              { scale: appear.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) },
            ],
          },
        ]}
      >
        {ITEMS.map((item, index) => (
          <Pressable
            key={item.key}
            onPress={() => onAction(item.key, request)}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            style={({ pressed }) => [
              styles.item,
              index > 0 && { borderTopWidth: HAIRLINE, borderTopColor: colors.separator },
              pressed && { backgroundColor: colors.fill },
            ]}
          >
            <Text style={[styles.itemText, { color: colors.label }]}>{item.label}</Text>
            <Ionicons name={item.icon} size={18} color={colors.label} />
          </Pressable>
        ))}
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  menu: {
    position: 'absolute',
    width: MENU_WIDTH,
    borderRadius: 14,
    overflow: 'hidden',
  },
  item: {
    height: ITEM_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  itemText: {
    fontSize: 16,
    fontWeight: '500',
    letterSpacing: -0.3,
  },
});

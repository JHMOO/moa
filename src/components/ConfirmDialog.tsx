import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../theme';

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** 지우기처럼 되돌리기 어려운 동작이면 빨간 버튼 */
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * 앱 안의 확인 창 — 안드로이드 기본 Alert 대신 앱 톤(오프화이트 카드 + 알약 버튼)으로 그린다.
 * 바깥을 누르거나 뒤로 가기를 누르면 취소.
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = '취소',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { colors, isDark } = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <Pressable
        style={[
          styles.backdrop,
          { backgroundColor: isDark ? 'rgba(0,0,0,0.6)' : 'rgba(17,17,17,0.32)' },
        ]}
        onPress={onCancel}
        accessibilityLabel="닫기"
      >
        {/* 카드 안을 눌러도 닫히지 않게 누름을 여기서 멈춘다 */}
        <Pressable
          style={[styles.card, { backgroundColor: colors.surface }]}
          onPress={() => undefined}
        >
          <Text style={[styles.title, { color: colors.label }]}>{title}</Text>
          {message ? (
            <Text style={[styles.message, { color: colors.secondaryLabel }]}>{message}</Text>
          ) : null}
          <View style={styles.buttons}>
            <Pressable
              onPress={onCancel}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.button,
                { backgroundColor: colors.fill, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Text style={[styles.buttonText, { color: colors.label }]}>{cancelLabel}</Text>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.button,
                {
                  backgroundColor: destructive ? colors.danger : colors.label,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <Text
                style={[styles.buttonText, { color: destructive ? '#FFFFFF' : colors.background }]}
              >
                {confirmLabel}
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 24,
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 18,
    gap: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: -0.2,
  },
  buttons: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  button: {
    flex: 1,
    height: 46,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
});

import * as SplashScreen from 'expo-splash-screen';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';

/**
 * 화면을 그리다 오류가 나면 빈 화면 대신 안내와 '다시 시도' 버튼을 보여 준다.
 * 기록은 기기에 그대로 있으므로, 다시 그리기만 하면 대부분 돌아온다.
 * (테마 컨텍스트 바깥에서도 동작하도록 색은 시스템 모드만 따른다)
 */
interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[moa] 화면 오류', error, info.componentStack);
    // 준비 중에 오류가 나도 스플래시에 갇히지 않게 닫는다
    SplashScreen.hideAsync().catch(() => {});
  }

  private retry = () => this.setState({ error: null });

  render() {
    if (this.state.error) {
      return <ErrorScreen message={this.state.error.message} onRetry={this.retry} />;
    }
    return this.props.children;
  }
}

function ErrorScreen({ message, onRetry }: { message: string; onRetry: () => void }) {
  const dark = useColorScheme() === 'dark';
  const label = dark ? '#F2F2F2' : '#111111';
  const secondary = dark ? '#9A9AA0' : '#6B6B70';
  return (
    <View style={[styles.root, { backgroundColor: dark ? '#1C1C1E' : '#FAF9F6' }]}>
      <Text style={[styles.title, { color: label }]}>화면을 그리다 문제가 생겼어요</Text>
      <Text style={[styles.body, { color: secondary }]}>
        루틴과 체크 기록은 기기에 그대로 있어요. 다시 시도해 보고, 계속되면 앱을 껐다 켜 주세요.
      </Text>
      <Text style={[styles.detail, { color: secondary }]} numberOfLines={3}>
        {message}
      </Text>
      <Pressable
        onPress={onRetry}
        accessibilityRole="button"
        style={({ pressed }) => [styles.button, { opacity: pressed ? 0.7 : 1 }]}
      >
        <Text style={styles.buttonLabel}>다시 시도</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  title: { fontSize: 18, fontWeight: '700', marginBottom: 10, textAlign: 'center' },
  body: { fontSize: 14, lineHeight: 21, textAlign: 'center' },
  detail: { fontSize: 12, marginTop: 14, textAlign: 'center' },
  button: {
    marginTop: 24,
    backgroundColor: '#2C7FF9',
    borderRadius: 14,
    paddingHorizontal: 28,
    paddingVertical: 13,
  },
  buttonLabel: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});

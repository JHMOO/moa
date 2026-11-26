import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, type StyleProp, type ViewStyle } from 'react-native';

interface FadeInProps {
  /** 목록에서의 순서 — 앞에서부터 조금씩 늦게 나타난다 (8번째부터는 같이) */
  index?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

/**
 * 처음 그려질 때 6pt 아래에서 살짝 떠오르며 나타난다 (0.26초).
 * 다시 그려질 때는 움직이지 않는다 — 마운트될 때 한 번뿐.
 */
export function FadeIn({ index = 0, style, children }: FadeInProps) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: 260,
      delay: Math.min(index, 7) * 35,
      useNativeDriver: true,
    }).start();
  }, [progress, index]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [
            { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

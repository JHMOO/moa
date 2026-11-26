import { useEffect, useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';

/**
 * 숫자가 이전 값에서 새 값으로 짧게 차오르는 텍스트 (0.5초, 끝에서 느려짐).
 * 처음 보일 때는 0에서 시작한다. 숫자만 돌려주므로 단위 Text 는 감싸는 쪽이 붙인다.
 */
export function useCountUp(value: number, duration = 520): number {
  const anim = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const id = anim.addListener(({ value: v }) => setShown(Math.round(v)));
    Animated.timing(anim, {
      toValue: value,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished) setShown(value);
    });
    return () => {
      anim.removeListener(id);
      anim.stopAnimation();
    };
  }, [value, duration, anim]);

  return shown;
}

export function CountUp({ value }: { value: number }) {
  return <>{useCountUp(value)}</>;
}

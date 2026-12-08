import { useMemo, useRef } from 'react';
import { Animated, Easing, PanResponder, useWindowDimensions } from 'react-native';

interface PageSwipeOptions {
  /** 가로로 넘겼을 때 — -1 = 이전, +1 = 다음 */
  onSwipe: (direction: -1 | 1) => void;
  /** 다음(미래)으로 넘어갈 수 있는지 — 오늘/이번 주처럼 끝이면 저항만 준다 */
  canGoNext: boolean;
  /** 끌 수 있는 스위치 (순서 편집 중에는 날짜가 넘어가지 않게) */
  enabled?: boolean;
}

/**
 * 좌우 페이지 넘김 제스처 — 루틴 화면(하루)과 달성률 화면(주·월·년)이 함께 쓴다.
 *
 * - 손가락을 따라 화면이 1:1로 밀린다.
 * - 끝(오늘·이번 주)에서 미래로 밀면 고무줄처럼 조금만 따라오고 제자리로 돌아온다.
 * - 넘어가면 지금 화면이 살짝 밀려 나가고, 새 기간 화면이 반대쪽에서 미끄러져 들어온다.
 *
 * 세로 스크롤과 겹치지 않도록 **가로 성분이 확실할 때만**(dx > 10 이고 dy의 1.4배 이상)
 * 제스처를 잡는다. 그래서 목록을 세로로 넘기거나 체크를 누르는 동작은 그대로 동작한다.
 */
export function usePageSwipe({ onSwipe, canGoNext, enabled = true }: PageSwipeOptions) {
  const { width } = useWindowDimensions();
  const translateX = useRef(new Animated.Value(0)).current;

  const widthRef = useRef(width);
  widthRef.current = width;
  const swipeRef = useRef(onSwipe);
  swipeRef.current = onSwipe;
  const canNextRef = useRef(canGoNext);
  canNextRef.current = canGoNext;
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  /** 넘김 애니메이션이 도는 동안은 새 제스처를 받지 않는다 */
  const busyRef = useRef(false);
  /** 이번 터치에서 실제로 가로로 밀었는지 — 밑에 깔린 버튼의 클릭을 삼길 때 쓴다 */
  const movedRef = useRef(false);

  /**
   * 스와이프가 끝난 직후에 따라오는 click 한 번을 먹어 둔다 (웹).
   * 목록의 루틴 줄처럼 누를 수 있는 요소 위에서 밀었을 때,
   * 손을 때는 순간 "줄 누름"까지 같이 동작해 수정 시트가 열리는 것을 막는다.
   * 네이티브에는 document 가 없고, 리스폰더를 빼앗았으므로 아무 일도 하지 않는다.
   */
  const swallowNextClick = () => {
    if (typeof document === 'undefined') return;
    const handler = (event: Event) => {
      event.stopPropagation();
      event.preventDefault();
    };
    document.addEventListener('click', handler, true);
    setTimeout(() => document.removeEventListener('click', handler, true), 400);
  };

  const panResponder = useMemo(() => {
    const springBack = () => {
      Animated.spring(translateX, {
        toValue: 0,
        useNativeDriver: true,
        speed: 20,
        bounciness: 0,
      }).start();
    };

    /** 넘김: 지금 화면이 밀려 나간 뒤, 새 화면이 반대쪽에서 들어온다 */
    const runTransition = (direction: -1 | 1) => {
      busyRef.current = true;
      const pageWidth = widthRef.current;
      const travel = Math.min(pageWidth * 0.3, 130);
      Animated.timing(translateX, {
        toValue: -direction * travel,
        duration: 120,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished) {
          busyRef.current = false;
          springBack();
          return;
        }
        // 데이터(날짜·기간)를 먼저 바꾸고, 새 화면을 반대쪽 끝에서 들여온다.
        swipeRef.current(direction);
        translateX.setValue(direction * travel);
        Animated.spring(translateX, {
          toValue: 0,
          useNativeDriver: true,
          speed: 18,
          bounciness: 0,
        }).start(() => {
          busyRef.current = false;
        });
      });
    };

    return PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      // ★ 캐린처 단계에서 받는다 — 목록의 루틴 줄(누를 수 있는 Pressable)이
      //   리스폰더를 먼저 쥐고 있으면 가로 밀기를 나중에 빼앗아내지 못해,
      //   스와이프가 "줄 누름"으로 끝나 수정 시트가 열리는 일이 있었다.
      onMoveShouldSetPanResponderCapture: (_event, gesture) =>
        enabledRef.current &&
        Math.abs(gesture.dx) > 10 &&
        Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.4,
      onMoveShouldSetPanResponder: (_event, gesture) =>
        enabledRef.current &&
        Math.abs(gesture.dx) > 10 &&
        Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.4,
      // 한 번 잡은 가로 제스처는 세로 스크롤에 빼앗기지 않게 한다.
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        movedRef.current = false;
        translateX.stopAnimation();
      },
      onPanResponderMove: (_event, gesture) => {
        let dx = gesture.dx;
        // 미래로는 넘어갈 수 없을 때 — 살짝만 따라오는 고무줄 저항
        if (dx < 0 && !canNextRef.current) {
          dx = -Math.min(Math.abs(dx) * 0.24, 40);
        }
        if (Math.abs(gesture.dx) > 12) movedRef.current = true;
        translateX.setValue(dx);
      },
      onPanResponderRelease: (_event, gesture) => {
        if (movedRef.current) swallowNextClick();
        // 넘김 애니메이션이 아직 도는 중이면 이번 밀기는 받아만 놓고 제자리로 —
        // 리스폰더는 잡아야 밑에 깔린 줄이 "누름"으로 처리되지 않는다.
        if (busyRef.current) {
          springBack();
          return;
        }
        const threshold = Math.min(64, widthRef.current * 0.16);
        const farEnough = Math.abs(gesture.dx) > threshold || Math.abs(gesture.vx) > 0.45;
        const toNext = gesture.dx < 0;

        if (!farEnough || (toNext && !canNextRef.current)) {
          springBack();
          return;
        }
        runTransition(toNext ? 1 : -1);
      },
      onPanResponderTerminate: () => {
        springBack();
      },
    });
  }, [translateX]);

  return { translateX, panHandlers: panResponder.panHandlers };
}

interface PagerSwipeOptions extends PageSwipeOptions {
  /** 이전(과거)으로 넘어갈 수 있는지 */
  canGoPrev?: boolean;
  /** true 를 돌려주면 이번 밀기는 잡지 않는다 (예: 위쪽 주간 띠 위에서 민 경우) */
  shouldIgnore?: () => boolean;
  /** 가로 밀기를 잡았을 때 true, 끝났을 때 false — 그동안 세로 스크롤을 잠근다 */
  onActiveChange?: (active: boolean) => void;
}

/**
 * 좌우 **페이저** 제스처 — 루틴 화면(하루 단위)이 쓴다.
 *
 * `usePageSwipe` 와 달리 이전·다음 날짜 화면을 양옆에 미리 그려 두고
 * (`[이전 | 지금 | 다음]` 세 장을 가로로 이어 붙인 띠), 손가락을 따라 띠 전체가 움직인다.
 * 그래서 밀기 시작하면 옆 날짜의 목록이 바로 보이고, 손을 떼면 그 화면이 끝까지
 * 미끄러져 들어온 뒤 날짜가 바뀐다 — 예전처럼 새 화면이 "뚝" 하고 나타나지 않는다.
 *
 * 화면은 날짜가 바뀐 직후 `settle()` 을 불러 띠를 가운데로 되돌린다
 * (새 '지금' 화면이 이미 가운데에 그려진 뒤라 눈에 보이는 점프가 없다).
 */
export function usePagerSwipe({
  onSwipe,
  canGoNext,
  canGoPrev = true,
  enabled = true,
  shouldIgnore,
  onActiveChange,
}: PagerSwipeOptions) {
  const { width } = useWindowDimensions();
  /** 가운데 페이지 기준 이동량 (0 = 지금 화면이 정확히 가운데) */
  const translateX = useRef(new Animated.Value(0)).current;

  const widthRef = useRef(width);
  widthRef.current = width;
  const swipeRef = useRef(onSwipe);
  swipeRef.current = onSwipe;
  const canNextRef = useRef(canGoNext);
  canNextRef.current = canGoNext;
  const canPrevRef = useRef(canGoPrev);
  canPrevRef.current = canGoPrev;
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const ignoreRef = useRef(shouldIgnore);
  ignoreRef.current = shouldIgnore;
  const activeRef = useRef(onActiveChange);
  activeRef.current = onActiveChange;
  const busyRef = useRef(false);
  /** 넘김마다 번호를 매겨, 앞선 넘김의 안전장치가 다음 넘김을 취소하지 않게 한다 */
  const seqRef = useRef(0);

  /** 날짜가 바뀐 뒤 — 띠를 가운데로 되돌리고 다음 제스처를 받는다 */
  const settle = useMemo(
    () => () => {
      translateX.setValue(0);
      busyRef.current = false;
      activeRef.current?.(false);
    },
    [translateX],
  );

  const panResponder = useMemo(() => {
    const springBack = () => {
      Animated.spring(translateX, {
        toValue: 0,
        useNativeDriver: true,
        speed: 22,
        bounciness: 0,
      }).start();
    };

    const shouldCapture = (dx: number, dy: number) =>
      enabledRef.current &&
      !busyRef.current &&
      !ignoreRef.current?.() &&
      Math.abs(dx) > 10 &&
      Math.abs(dx) > Math.abs(dy) * 1.4;

    return PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponderCapture: (_event, gesture) =>
        shouldCapture(gesture.dx, gesture.dy),
      onMoveShouldSetPanResponder: (_event, gesture) => shouldCapture(gesture.dx, gesture.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        translateX.stopAnimation();
        activeRef.current?.(true);
      },
      onPanResponderMove: (_event, gesture) => {
        let dx = gesture.dx;
        const pageWidth = widthRef.current;
        // 넘어갈 수 없는 쪽(오늘 이후)은 고무줄처럼 조금만 따라온다.
        if (dx < 0 && !canNextRef.current) dx = -Math.min(Math.abs(dx) * 0.24, 40);
        if (dx > 0 && !canPrevRef.current) dx = Math.min(dx * 0.24, 40);
        translateX.setValue(Math.max(-pageWidth, Math.min(pageWidth, dx)));
      },
      onPanResponderRelease: (_event, gesture) => {
        activeRef.current?.(false);
        const pageWidth = widthRef.current;
        const threshold = Math.min(64, pageWidth * 0.16);
        const farEnough = Math.abs(gesture.dx) > threshold || Math.abs(gesture.vx) > 0.45;
        const toNext = gesture.dx < 0;
        const allowed = toNext ? canNextRef.current : canPrevRef.current;

        if (!farEnough || !allowed) {
          springBack();
          return;
        }

        const direction: -1 | 1 = toNext ? 1 : -1;
        const seq = ++seqRef.current;
        busyRef.current = true;
        // 남은 거리에 맞춰 속도를 정해, 빠르게 튕기면 빠르게 · 천천히 밀면 부드럽게 들어온다.
        const remaining = pageWidth - Math.abs(gesture.dx);
        const speed = Math.max(Math.abs(gesture.vx), 1.1); // px/ms
        Animated.timing(translateX, {
          toValue: -direction * pageWidth,
          duration: Math.max(140, Math.min(300, remaining / speed)),
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (!finished) {
            busyRef.current = false;
            springBack();
            return;
          }
          // 옆 화면이 가운데에 다 들어온 상태 — 이제 날짜를 바꾼다. settle() 이 띠를 되돌린다.
          swipeRef.current(direction);
          // 안전장치: 날짜가 바뀌지 않아 settle() 이 오지 않으면 제자리로 되돌린다.
          setTimeout(() => {
            if (busyRef.current && seqRef.current === seq) {
              busyRef.current = false;
              springBack();
            }
          }, 600);
        });
      },
      onPanResponderTerminate: () => {
        activeRef.current?.(false);
        busyRef.current = false;
        springBack();
      },
    });
  }, [translateX]);

  /**
   * 안전장치: 손가락을 뗐는데 PanResponder 가 release/terminate 를 못 받는 경우가 있다
   * (iOS 에서 안쪽 ScrollView 와 응답자를 주고받다 끝날 때). 그러면 '넘기는 중' 이
   * true 로 남아 세로 스크롤이 계속 잠겼다. 터치가 끝나면 무조건 잠금을 푼다.
   */
  const panHandlers = useMemo(() => {
    const release = () => activeRef.current?.(false);
    return {
      ...panResponder.panHandlers,
      onTouchEndCapture: release,
      onTouchCancelCapture: release,
    };
  }, [panResponder]);

  return { translateX, panHandlers, settle, pageWidth: width };
}

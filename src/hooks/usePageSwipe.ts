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
        const farEnough =
          Math.abs(gesture.dx) > threshold || Math.abs(gesture.vx) > 0.45;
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

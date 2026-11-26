import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  StyleSheet,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
  type PanResponderGestureState,
} from 'react-native';

import { routinePointColor } from '../constants/emojiPalette';
import type { Routine } from '../models/types';
import { RoutineRow } from './RoutineRow';

/** 루틴 한 줄의 고정 높이 (RoutineRow 의 height 와 같아야 한다) */
const ROW_HEIGHT = 56;
/** 손가락이 화면 위·아래 이 안쪽에 오면 목록이 저절로 스크롤된다 */
const AUTOSCROLL_EDGE = 110;
/** 자동 스크롤 한 번에 움직이는 거리 (px) */
const AUTOSCROLL_STEP = 14;
const AUTOSCROLL_INTERVAL = 40;

interface SortableRoutineListProps {
  /** 지금 순서대로 그릴 루틴 (드래그로 바뀐 순서 포함) */
  routines: Routine[];
  /** 드래그로 자리가 바뀔 때마다 새 id 순서를 알린다 (완료를 눌러야 저장) */
  onOrderChange: (orderedIds: string[]) => void;
  /** 드래그가 시작·끝날 때 — 그동안 화면 스와이프를 잠근다 */
  onDragActiveChange?: (dragging: boolean) => void;
  /** 부모 ScrollView 의 지금 스크롤 위치 */
  getScrollOffset: () => number;
  /** 부모 ScrollView 를 dy 만큼 즉시 스크롤 (드래그 중 가장자리 자동 스크롤) */
  onScrollBy: (dy: number) => void;
  /** 삭제하려고 고른 루틴 id */
  selectedIds?: ReadonlySet<string>;
  /** 체크박스를 눌러 고르기/풀기 */
  onToggleSelect?: (id: string) => void;
}

interface DragState {
  id: string;
  /** 드래그를 시작한 자리 (목록 안에서의 줄 번호) */
  startIndex: number;
  /** 손가락이 처음 닿은 화면 좌표 */
  startPageY: number;
  /** 드래그 시작 시점의 스크롤 위치 */
  startScroll: number;
  /** 마지막으로 본 손가락 좌표 */
  pointerY: number;
}

/**
 * 순서 편집용 드래그 목록.
 *
 * 예전의 ↑ / ↓ 버튼 대신, 각 줄 오른쪽의 ≡ 핸들을 잡아 위아래로 끌면
 *   · 끌고 있는 줄은 손가락을 그대로 따라가며 살짝 떠오르고(배경·그림자·확대)
 *   · 지나가는 자리의 줄들은 스프링으로 부드럽게 자리를 비켜 준다.
 * '완료'를 누르면 부모가 이 순서를 `sortOrder` 로 저장하고 위젯 스냅샷도 갱신된다.
 *
 * 줄들은 컨테이너 안에서 절대 위치 + translateY 로만 움직인다. 그래서 재배치가
 * 레이아웃을 다시 계산하지 않아 30개짜리 목록에서도 끊기지 않는다.
 */
export function SortableRoutineList({
  routines,
  onOrderChange,
  onDragActiveChange,
  getScrollOffset,
  onScrollBy,
  selectedIds,
  onToggleSelect,
}: SortableRoutineListProps) {
  const { height: windowHeight } = useWindowDimensions();
  const [draggingId, setDraggingId] = useState<string | null>(null);

  /** 루틴 id → 세로 위치 (translateY) */
  const offsets = useRef(new Map<string, Animated.Value>()).current;
  /** 지금 그려진 순서 — 드래그 계산은 항상 이 값을 기준으로 한다 */
  const orderRef = useRef<string[]>(routines.map((routine) => routine.id));
  orderRef.current = routines.map((routine) => routine.id);

  const dragRef = useRef<DragState | null>(null);
  const pointerRef = useRef(0);
  const autoScrollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const windowHeightRef = useRef(windowHeight);
  windowHeightRef.current = windowHeight;
  const scrollApiRef = useRef({ getScrollOffset, onScrollBy });
  scrollApiRef.current = { getScrollOffset, onScrollBy };
  const orderChangeRef = useRef(onOrderChange);
  orderChangeRef.current = onOrderChange;

  const offsetOf = useCallback(
    (id: string) => {
      let value = offsets.get(id);
      if (!value) {
        value = new Animated.Value(0);
        offsets.set(id, value);
      }
      return value;
    },
    [offsets],
  );

  /** 손가락 위치 → 지금 순서에서의 목표 자리 — 바뀌었으면 순서를 즉시 갱신한다 */
  const applyDrag = useCallback(() => {
    const drag = dragRef.current;
    if (!drag) return;

    const ids = orderRef.current;
    const currentIndex = ids.indexOf(drag.id);
    if (currentIndex < 0) return;

    const scrollDelta = scrollApiRef.current.getScrollOffset() - drag.startScroll;
    const dy = drag.pointerY - drag.startPageY + scrollDelta;
    const rawY = drag.startIndex * ROW_HEIGHT + dy;
    const limit = Math.max(0, (ids.length - 1) * ROW_HEIGHT);
    const y = Math.max(0, Math.min(limit, rawY));

    const nextIndex = Math.max(
      0,
      Math.min(ids.length - 1, Math.round(y / ROW_HEIGHT)),
    );
    if (nextIndex !== currentIndex) {
      const next = [...ids];
      const [moved] = next.splice(currentIndex, 1);
      next.splice(nextIndex, 0, moved);
      // 다음 틱이 새 순서를 바로 보도록 여기서 먼저 반영해 둔다.
      orderRef.current = next;
      orderChangeRef.current(next);
    }

    offsetOf(drag.id).setValue(y);
  }, [offsetOf]);

  const stopAutoScroll = useCallback(() => {
    if (autoScrollRef.current !== null) {
      clearInterval(autoScrollRef.current);
      autoScrollRef.current = null;
    }
  }, []);

  const beginDrag = useCallback(
    (id: string) => {
      const ids = orderRef.current;
      const startIndex = ids.indexOf(id);
      if (startIndex < 0) return;

      dragRef.current = {
        id,
        startIndex,
        startPageY: pointerRef.current,
        startScroll: scrollApiRef.current.getScrollOffset(),
        pointerY: pointerRef.current,
      };
      setDraggingId(id);
      onDragActiveChange?.(true);

      stopAutoScroll();
      autoScrollRef.current = setInterval(() => {
        const drag = dragRef.current;
        if (!drag) return;
        const edge = AUTOSCROLL_EDGE;
        const bottomEdge = windowHeightRef.current - edge - 40;
        let delta = 0;
        if (drag.pointerY < edge) {
          delta = -Math.min(AUTOSCROLL_STEP, Math.ceil((edge - drag.pointerY) / 4));
        } else if (drag.pointerY > bottomEdge) {
          delta = Math.min(AUTOSCROLL_STEP, Math.ceil((drag.pointerY - bottomEdge) / 4));
        }
        if (delta !== 0) {
          scrollApiRef.current.onScrollBy(delta);
          applyDrag();
        }
      }, AUTOSCROLL_INTERVAL);
    },
    [applyDrag, onDragActiveChange, stopAutoScroll],
  );

  const moveDrag = useCallback(
    (pageY: number) => {
      pointerRef.current = pageY;
      const drag = dragRef.current;
      if (!drag) return;
      drag.pointerY = pageY;
      applyDrag();
    },
    [applyDrag],
  );

  const endDrag = useCallback(() => {
    const drag = dragRef.current;
    dragRef.current = null;
    stopAutoScroll();
    setDraggingId(null);
    onDragActiveChange?.(false);
    if (!drag) return;

    // 남은 줄들은 자기 자리로 스프링처럼 정렬된다 (아래 useEffect).
  }, [onDragActiveChange, stopAutoScroll]);

  // 끄는 도중 목록이 사라지면(다른 손가락으로 '완료') 화면이 '드래그 중'에 갇히지 않게 풀어 준다
  const dragActiveChangeRef = useRef(onDragActiveChange);
  dragActiveChangeRef.current = onDragActiveChange;
  useEffect(
    () => () => {
      if (dragRef.current) {
        dragRef.current = null;
        dragActiveChangeRef.current?.(false);
      }
    },
    [],
  );

  // 드래그가 끝나면 모든 줄을 제자리로 — 드래그 중이 아닌 줄은 순서가 바뀔 때마다 부드럽게 이동.
  useEffect(() => {
    routines.forEach((routine, index) => {
      if (routine.id === draggingId) return;
      Animated.spring(offsetOf(routine.id), {
        toValue: index * ROW_HEIGHT,
        useNativeDriver: true,
        speed: 22,
        bounciness: 0,
      }).start();
    });
  }, [routines, draggingId, offsetOf]);

  useEffect(() => stopAutoScroll, [stopAutoScroll]);

  return (
    <View style={[styles.container, { height: Math.max(1, routines.length * ROW_HEIGHT) }]}>
      {routines.map((routine, index) => (
        <SortableRow
          key={routine.id}
          routine={routine}
          index={index}
          translateY={offsetOf(routine.id)}
          dragging={routine.id === draggingId}
          onPointer={moveDrag}
          onDragStart={beginDrag}
          onDragEnd={endDrag}
          selected={selectedIds?.has(routine.id) ?? false}
          onSelect={() => onToggleSelect?.(routine.id)}
        />
      ))}
    </View>
  );
}

interface SortableRowProps {
  routine: Routine;
  index: number;
  translateY: Animated.Value;
  dragging: boolean;
  onPointer: (pageY: number) => void;
  onDragStart: (id: string) => void;
  onDragEnd: () => void;
  selected: boolean;
  onSelect: () => void;
}

/**
 * 한 줄 — 핸들(≡)을 누르는 순간 제스처를 잡고, 손가락이 움직이는 동안 부모에 좌표만 알린다.
 * 좌표 계산·순서 갱신은 부모(SortableRoutineList)가 한 곳에서 처리한다.
 */
function SortableRow({
  routine,
  index,
  translateY,
  dragging,
  onPointer,
  onDragStart,
  onDragEnd,
  selected,
  onSelect,
}: SortableRowProps) {
  const api = useRef({ onPointer, onDragStart, onDragEnd });
  api.current = { onPointer, onDragStart, onDragEnd };
  const idRef = useRef(routine.id);
  idRef.current = routine.id;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (event: GestureResponderEvent) => {
          api.current.onPointer(event.nativeEvent.pageY);
          api.current.onDragStart(idRef.current);
        },
        onPanResponderMove: (
          event: GestureResponderEvent,
          _gesture: PanResponderGestureState,
        ) => {
          api.current.onPointer(event.nativeEvent.pageY);
        },
        onPanResponderRelease: () => api.current.onDragEnd(),
        onPanResponderTerminate: () => api.current.onDragEnd(),
      }),
    [],
  );

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.row,
        {
          transform: [{ translateY }],
          zIndex: dragging ? 10 : 0,
        },
      ]}
    >
      <RoutineRow
        routine={routine}
        completed={false}
        color={routinePointColor(routine)}
        isFirst={index === 0}
        editing
        dragging={dragging}
        onToggle={() => undefined}
        onEdit={() => undefined}
        dragHandlers={panResponder.panHandlers as unknown as Record<string, unknown>}
        selected={selected}
        onSelect={onSelect}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },
  row: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: ROW_HEIGHT,
  },
});

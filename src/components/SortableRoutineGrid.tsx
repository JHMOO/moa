import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  StyleSheet,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
} from 'react-native';

import { routinePointColor } from '../constants/emojiPalette';
import type { Routine } from '../models/types';
import {
  CARD_COLUMNS,
  CARD_GAP,
  CARD_HEIGHT,
  RoutineCard,
  cardPosition,
  gridHeightFor,
} from './RoutineCard';

const AUTOSCROLL_EDGE = 110;
const AUTOSCROLL_STEP = 14;
const AUTOSCROLL_INTERVAL = 40;

interface SortableRoutineGridProps {
  routines: Routine[];
  /** 카드 한 장의 폭 */
  cardWidth: number;
  onOrderChange: (orderedIds: string[]) => void;
  onDragActiveChange?: (dragging: boolean) => void;
  getScrollOffset: () => number;
  onScrollBy: (dy: number) => void;
  selectedIds?: ReadonlySet<string>;
  onToggleSelect?: (id: string) => void;
}

interface DragState {
  id: string;
  startIndex: number;
  startPageX: number;
  startPageY: number;
  startScroll: number;
  pointerX: number;
  pointerY: number;
}

/**
 * 카드 방식의 순서 편집 — SortableRoutineList 의 3열 그리드판.
 * 카드 오른쪽 위 ≡ 핸들을 잡아 끌면 카드가 손가락을 따라오고, 지나가는 자리의 카드들이
 * 스프링으로 비켜 준다. 카드들은 절대 위치 + translate 로만 움직여 레이아웃을 다시 계산하지 않는다.
 */
export function SortableRoutineGrid({
  routines,
  cardWidth,
  onOrderChange,
  onDragActiveChange,
  getScrollOffset,
  onScrollBy,
  selectedIds,
  onToggleSelect,
}: SortableRoutineGridProps) {
  const { height: windowHeight } = useWindowDimensions();
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const positions = useRef(new Map<string, Animated.ValueXY>()).current;
  const orderRef = useRef<string[]>(routines.map((routine) => routine.id));
  orderRef.current = routines.map((routine) => routine.id);

  const dragRef = useRef<DragState | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const autoScrollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const windowHeightRef = useRef(windowHeight);
  windowHeightRef.current = windowHeight;
  const cardWidthRef = useRef(cardWidth);
  cardWidthRef.current = cardWidth;
  const scrollApiRef = useRef({ getScrollOffset, onScrollBy });
  scrollApiRef.current = { getScrollOffset, onScrollBy };
  const orderChangeRef = useRef(onOrderChange);
  orderChangeRef.current = onOrderChange;

  const positionOf = useCallback(
    (id: string) => {
      let value = positions.get(id);
      if (!value) {
        const index = Math.max(0, orderRef.current.indexOf(id));
        value = new Animated.ValueXY(cardPosition(index, cardWidthRef.current));
        positions.set(id, value);
      }
      return value;
    },
    [positions],
  );

  const applyDrag = useCallback(() => {
    const drag = dragRef.current;
    if (!drag) return;
    const ids = orderRef.current;
    const currentIndex = ids.indexOf(drag.id);
    if (currentIndex < 0) return;

    const width = cardWidthRef.current;
    const start = cardPosition(drag.startIndex, width);
    const scrollDelta = scrollApiRef.current.getScrollOffset() - drag.startScroll;
    const maxX = (CARD_COLUMNS - 1) * (width + CARD_GAP);
    const lastRow = Math.floor((ids.length - 1) / CARD_COLUMNS);
    const maxY = lastRow * (CARD_HEIGHT + CARD_GAP);
    const x = clamp(start.x + drag.pointerX - drag.startPageX, 0, maxX);
    const y = clamp(start.y + drag.pointerY - drag.startPageY + scrollDelta, 0, maxY);

    const column = clamp(Math.round(x / (width + CARD_GAP)), 0, CARD_COLUMNS - 1);
    const row = clamp(Math.round(y / (CARD_HEIGHT + CARD_GAP)), 0, lastRow);
    const nextIndex = clamp(row * CARD_COLUMNS + column, 0, ids.length - 1);
    if (nextIndex !== currentIndex) {
      const next = [...ids];
      const [moved] = next.splice(currentIndex, 1);
      next.splice(nextIndex, 0, moved);
      orderRef.current = next;
      orderChangeRef.current(next);
    }
    positionOf(drag.id).setValue({ x, y });
  }, [positionOf]);

  const stopAutoScroll = useCallback(() => {
    if (autoScrollRef.current !== null) {
      clearInterval(autoScrollRef.current);
      autoScrollRef.current = null;
    }
  }, []);

  const beginDrag = useCallback(
    (id: string) => {
      const startIndex = orderRef.current.indexOf(id);
      if (startIndex < 0) return;
      dragRef.current = {
        id,
        startIndex,
        startPageX: pointerRef.current.x,
        startPageY: pointerRef.current.y,
        startScroll: scrollApiRef.current.getScrollOffset(),
        pointerX: pointerRef.current.x,
        pointerY: pointerRef.current.y,
      };
      setDraggingId(id);
      onDragActiveChange?.(true);

      stopAutoScroll();
      autoScrollRef.current = setInterval(() => {
        const drag = dragRef.current;
        if (!drag) return;
        const bottomEdge = windowHeightRef.current - AUTOSCROLL_EDGE - 40;
        let delta = 0;
        if (drag.pointerY < AUTOSCROLL_EDGE) {
          delta = -Math.min(AUTOSCROLL_STEP, Math.ceil((AUTOSCROLL_EDGE - drag.pointerY) / 4));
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
    (pageX: number, pageY: number) => {
      pointerRef.current = { x: pageX, y: pageY };
      const drag = dragRef.current;
      if (!drag) return;
      drag.pointerX = pageX;
      drag.pointerY = pageY;
      applyDrag();
    },
    [applyDrag],
  );

  const endDrag = useCallback(() => {
    dragRef.current = null;
    stopAutoScroll();
    setDraggingId(null);
    onDragActiveChange?.(false);
  }, [onDragActiveChange, stopAutoScroll]);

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

  // 끌고 있지 않은 카드는 순서·폭이 바뀔 때마다 제자리로 부드럽게 이동한다.
  useEffect(() => {
    routines.forEach((routine, index) => {
      if (routine.id === draggingId) return;
      Animated.spring(positionOf(routine.id), {
        toValue: cardPosition(index, cardWidth),
        useNativeDriver: true,
        speed: 22,
        bounciness: 0,
      }).start();
    });
  }, [routines, draggingId, cardWidth, positionOf]);

  useEffect(() => stopAutoScroll, [stopAutoScroll]);

  return (
    <View style={[styles.container, { height: gridHeightFor(routines.length) }]}>
      {routines.map((routine) => (
        <SortableCard
          key={routine.id}
          routine={routine}
          cardWidth={cardWidth}
          position={positionOf(routine.id)}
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

interface SortableCardProps {
  routine: Routine;
  cardWidth: number;
  position: Animated.ValueXY;
  dragging: boolean;
  onPointer: (pageX: number, pageY: number) => void;
  onDragStart: (id: string) => void;
  onDragEnd: () => void;
  selected: boolean;
  onSelect: () => void;
}

function SortableCard({
  routine,
  cardWidth,
  position,
  dragging,
  onPointer,
  onDragStart,
  onDragEnd,
  selected,
  onSelect,
}: SortableCardProps) {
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
          api.current.onPointer(event.nativeEvent.pageX, event.nativeEvent.pageY);
          api.current.onDragStart(idRef.current);
        },
        onPanResponderMove: (event: GestureResponderEvent) => {
          api.current.onPointer(event.nativeEvent.pageX, event.nativeEvent.pageY);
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
        styles.cell,
        {
          width: cardWidth,
          transform: position.getTranslateTransform(),
          zIndex: dragging ? 10 : 0,
        },
      ]}
    >
      <RoutineCard
        routine={routine}
        completed={false}
        color={routinePointColor(routine)}
        width={cardWidth}
        editing
        dragging={dragging}
        onToggle={noop}
        onEdit={noop}
        dragHandlers={panResponder.panHandlers as unknown as Record<string, unknown>}
        selected={selected}
        onSelect={onSelect}
      />
    </Animated.View>
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function noop() {}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    marginTop: 8,
  },
  cell: {
    position: 'absolute',
    left: 0,
    top: 0,
    height: CARD_HEIGHT,
  },
});

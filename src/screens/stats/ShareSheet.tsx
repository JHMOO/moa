import { useEffect, useRef, useState } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cardWidthFor } from '../../components/RoutineCard';
import { SegmentedControl } from '../../components/SegmentedControl';
import { useTheme } from '../../theme';
import { HeroCard, RoutineCardGrid, StatCardRow } from './DashboardCards';
import type { DashboardData } from './dashboardData';
import { afterModalClose, captureView, shareImage } from './share';

type ViewInstance = React.ComponentRef<typeof View>;

export type ShareRatio = 'square' | 'story' | 'screen';

const RATIOS: ReadonlyArray<{ key: ShareRatio; label: string }> = [
  { key: 'square', label: '정사각형' },
  { key: 'story', label: '스토리' },
  { key: 'screen', label: '화면 그대로' },
];

export interface ShareParts {
  hero: boolean;
  stats: boolean;
  routines: boolean;
}

const CHIPS: ReadonlyArray<{ key: keyof ShareParts; label: string }> = [
  { key: 'hero', label: '달성률' },
  { key: 'stats', label: '기록 3칸' },
  { key: 'routines', label: '루틴' },
];

/** 공유 이미지 폭 (pt) — 찍을 때 기기 배율(@3x)로 나온다 */
const CANVAS_WIDTH = 360;
const CANVAS_PADDING = 20;

function canvasHeight(ratio: ShareRatio, natural: number): number {
  if (ratio === 'square') return CANVAS_WIDTH;
  if (ratio === 'story') return Math.round((CANVAS_WIDTH * 16) / 9);
  return natural;
}

/**
 * 공유 이미지 — 제목(`이번 주 모아`) + 히어로 카드 + 기록 3칸 + 루틴 첫 줄 + 브랜드.
 * 비율이 정해져 있으면(정사각형·스토리) 내용이 넘칠 때 통째로 줄여 가운데에 놓는다.
 */
function ShareCanvas({
  data,
  parts,
  ratio,
  onNaturalHeight,
}: {
  data: DashboardData;
  parts: ShareParts;
  ratio: ShareRatio;
  /** 비율 없이 그린 높이 ('화면 그대로' 미리보기 크기) */
  onNaturalHeight?: (height: number) => void;
}) {
  const { colors } = useTheme();
  const inner = CANVAS_WIDTH - CANVAS_PADDING * 2;
  const [contentHeight, setContentHeight] = useState(0);
  const natural = contentHeight + CANVAS_PADDING * 2 + BRAND_HEIGHT;
  const fixed = ratio !== 'screen';
  const height = fixed ? canvasHeight(ratio, natural) : undefined;
  const available = (height ?? natural) - CANVAS_PADDING * 2 - BRAND_HEIGHT;
  const scale =
    fixed && contentHeight > 0 ? Math.min(1, available / Math.max(1, contentHeight)) : 1;
  const firstRow = data.routines.slice(0, 3);
  return (
    <View
      collapsable={false}
      style={[styles.canvas, { width: CANVAS_WIDTH, height, backgroundColor: colors.background }]}
    >
      <View style={[styles.canvasBody, fixed && styles.canvasBodyFixed]}>
        <View
          onLayout={(event) => {
            const next = Math.ceil(event.nativeEvent.layout.height);
            if (next !== contentHeight) setContentHeight(next);
            onNaturalHeight?.(next + CANVAS_PADDING * 2 + BRAND_HEIGHT);
          }}
          style={[styles.canvasContent, { width: inner, transform: [{ scale }] }]}
        >
          <View style={styles.canvasTitleBlock}>
            <Text style={[styles.canvasTitle, { color: colors.label }]}>{data.shareTitle}</Text>
            <Text style={[styles.canvasSubtitle, { color: colors.secondaryLabel }]}>
              {data.shareSubtitle}
            </Text>
          </View>
          {parts.hero ? <HeroCard data={data} width={inner} animate={false} /> : null}
          {parts.stats ? <StatCardRow stats={data.stats} width={inner} /> : null}
          {parts.routines && firstRow.length > 0 ? (
            <RoutineCardGrid cards={firstRow} cardWidth={cardWidthFor(inner)} />
          ) : null}
        </View>
      </View>
      <Text style={[styles.brand, { color: colors.tertiaryLabel }]}>모아 · 매일의 루틴</Text>
    </View>
  );
}

/**
 * 공유 버튼 시트 '달성 카드 공유' — 실제 카드로 만든 이미지를 미리 보고,
 * 비율(정사각형 · 스토리 · 화면 그대로)과 넣을 카드(달성률 · 기록 3칸 · 루틴)를 고른다.
 * '화면 그대로'는 예전처럼 지금 화면 전체를 찍는다(onShareScreen).
 */
export function ShareSheet({
  data,
  visible,
  onClose,
  onShareScreen,
}: {
  data: DashboardData | null;
  visible: boolean;
  onClose: () => void;
  onShareScreen: () => void;
}) {
  const { colors, isDark } = useTheme();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [ratio, setRatio] = useState<ShareRatio>('story');
  const [parts, setParts] = useState<ShareParts>({ hero: true, stats: true, routines: true });
  const [natural, setNatural] = useState(560);
  const [busy, setBusy] = useState(false);
  const canvasRef = useRef<ViewInstance>(null);
  const slide = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    slide.setValue(0);
    Animated.timing(slide, {
      toValue: 1,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [visible, slide]);

  if (!visible || !data) return null;

  const dismiss = (then?: () => void) => {
    Animated.timing(slide, {
      toValue: 0,
      duration: 220,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      onClose();
      then?.();
    });
  };

  const share = async () => {
    if (busy) return;
    if (ratio === 'screen') {
      dismiss(onShareScreen);
      return;
    }
    setBusy(true);
    try {
      const uri = canvasRef.current ? await captureView(canvasRef.current) : null;
      dismiss();
      if (uri) {
        await afterModalClose();
        await shareImage(uri);
      }
    } catch {
      // 찍지 못하거나 공유를 취소해도 그대로 둔다
    } finally {
      setBusy(false);
    }
  };

  const toggle = (key: keyof ShareParts) =>
    setParts((current) => {
      const next = { ...current, [key]: !current[key] };
      // 하나는 남긴다
      return next.hero || next.stats || next.routines ? next : current;
    });

  const height = canvasHeight(ratio, natural);
  const previewBoxHeight = Math.min(400, screenHeight * 0.46);
  const previewScale = Math.min(previewBoxHeight / height, (screenWidth - 80) / CANVAS_WIDTH);
  const sheetHeight = Math.min(
    screenHeight - insets.top - 40,
    previewBoxHeight + 240 + insets.bottom,
  );

  return (
    <Modal
      transparent
      visible
      animationType="none"
      statusBarTranslucent
      onRequestClose={() => dismiss()}
    >
      {/* 찍는 용도 — 화면 밖에 실제 크기로 그려 둔다 */}
      <View pointerEvents="none" style={styles.offscreen}>
        <View ref={canvasRef} collapsable={false}>
          <ShareCanvas
            data={data}
            parts={parts}
            ratio={ratio}
            onNaturalHeight={(next) => {
              if (Math.abs(next - natural) > 1) setNatural(next);
            }}
          />
        </View>
      </View>

      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={() => dismiss()}
        accessibilityLabel="공유 닫기"
      >
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: '#000000',
              opacity: slide.interpolate({
                inputRange: [0, 1],
                outputRange: [0, isDark ? 0.55 : 0.32],
              }),
            },
          ]}
        />
      </Pressable>

      <Animated.View
        style={[
          styles.sheet,
          {
            height: sheetHeight,
            paddingBottom: insets.bottom + 12,
            backgroundColor: colors.surface,
            transform: [
              {
                translateY: slide.interpolate({
                  inputRange: [0, 1],
                  outputRange: [sheetHeight + 40, 0],
                }),
              },
            ],
          },
        ]}
      >
        <View style={[styles.grabber, { backgroundColor: colors.hairline }]} />
        <View style={styles.sheetHead}>
          <Pressable onPress={() => dismiss()} hitSlop={10} accessibilityRole="button">
            <Text style={[styles.headButton, { color: colors.tint }]}>취소</Text>
          </Pressable>
          <Text style={[styles.sheetTitle, { color: colors.label }]}>달성 카드 공유</Text>
          <Pressable
            onPress={share}
            disabled={busy}
            hitSlop={10}
            accessibilityRole="button"
            style={{ opacity: busy ? 0.5 : 1 }}
          >
            <Text style={[styles.headButton, styles.headButtonStrong, { color: colors.tint }]}>
              공유
            </Text>
          </Pressable>
        </View>

        <View style={[styles.previewArea, { height: previewBoxHeight }]}>
          <View
            style={[
              styles.previewFrame,
              {
                width: CANVAS_WIDTH * previewScale,
                height: height * previewScale,
                borderColor: colors.separator,
              },
            ]}
          >
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: (CANVAS_WIDTH * previewScale - CANVAS_WIDTH) / 2,
                top: (height * previewScale - height) / 2,
                width: CANVAS_WIDTH,
                height,
                transform: [{ scale: previewScale }],
              }}
            >
              <ShareCanvas data={data} parts={parts} ratio={ratio} />
            </View>
          </View>
        </View>

        <View style={styles.controls}>
          <SegmentedControl segments={RATIOS} value={ratio} onChange={setRatio} />
          <View style={styles.chips}>
            {CHIPS.map((chip) => {
              const on = parts[chip.key];
              const disabled = ratio === 'screen';
              return (
                <Pressable
                  key={chip.key}
                  onPress={() => toggle(chip.key)}
                  disabled={disabled}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on, disabled }}
                  style={({ pressed }) => [
                    styles.chip,
                    {
                      backgroundColor: on ? colors.tintSoft : colors.fill,
                      opacity: disabled ? 0.4 : pressed ? 0.6 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[styles.chipText, { color: on ? colors.tint : colors.secondaryLabel }]}
                  >
                    {on ? '✓ ' : '+ '}
                    {chip.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {ratio === 'screen' ? (
            <Text style={[styles.hint, { color: colors.tertiaryLabel }]}>
              지금 보고 있는 달성률 화면 전체를 그대로 찍어요.
            </Text>
          ) : null}
        </View>
      </Animated.View>
    </Modal>
  );
}

const BRAND_HEIGHT = 22;

const styles = StyleSheet.create({
  offscreen: {
    position: 'absolute',
    left: -10000,
    top: 0,
  },
  canvas: {
    padding: CANVAS_PADDING,
    overflow: 'hidden',
  },
  canvasBody: {
    alignItems: 'center',
  },
  canvasBodyFixed: {
    flex: 1,
    justifyContent: 'center',
  },
  canvasContent: {
    gap: 10,
  },
  canvasTitleBlock: {
    gap: 2,
    marginBottom: 2,
  },
  canvasTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  canvasSubtitle: {
    fontSize: 13,
    fontWeight: '600',
  },
  brand: {
    height: BRAND_HEIGHT,
    paddingTop: 8,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: 2.5,
    marginTop: 8,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 44,
    marginTop: 4,
  },
  headButton: {
    fontSize: 17,
    fontWeight: '500',
  },
  headButtonStrong: {
    fontWeight: '700',
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  previewArea: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 8,
  },
  previewFrame: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
  controls: {
    gap: 12,
    marginTop: 8,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  hint: {
    fontSize: 12.5,
    fontWeight: '500',
  },
});

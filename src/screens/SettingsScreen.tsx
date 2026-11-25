import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import appConfig from '../../app.json';
import {
  ACCENT_COLORS,
  THEME_MODE_OPTIONS,
  accentColor,
  type AccentKey,
  type AppSettings,
} from '../storage/appSettings';
import { SCREEN_PADDING, useTheme } from '../theme';

interface SettingsScreenProps {
  settings: AppSettings;
  /** 플로팅 탭바·+ 버튼에 가리지 않도록 주는 아래 여백 */
  bottomPadding: number;
  onUpdate: (patch: Partial<AppSettings>) => void;
}

const APP_VERSION = appConfig.expo.version;

/**
 * 설정 화면 — 레퍼런스처럼 제목·구역 라벨·동그란 스와치만.
 *
 *  - 앱 포인트 색상: 12가지 스와치 중 하나를 고르면 `+` 버튼, 스위치, 오늘 표시 점 등
 *    테마의 포인트 색을 쓰는 곳이 앱 전체에서 즉시 바뀐다.
 *  - 테마: 시스템 · 라이트 · 다크 — 고르는 즉시 화면 색이 바뀐다.
 * 두 값은 AsyncStorage에 저장돼 앱을 다시 켜도 유지된다.
 */
export function SettingsScreen({ settings, bottomPadding, onUpdate }: SettingsScreenProps) {
  const { colors, isDark } = useTheme();
  const [pressedAccent, setPressedAccent] = useState<AccentKey | null>(null);

  const swatchColor = (key: AccentKey) => {
    const accent = accentColor(key);
    return isDark ? accent.dark : accent.light;
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.label }]}>설정</Text>
      </View>

      {/* 앱 포인트 색상 */}
      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.secondaryLabel }]}>
          앱 포인트 색상
        </Text>
        <View style={styles.swatchGrid}>
          {ACCENT_COLORS.map((accent) => {
            const selected = accent.key === settings.accent;
            return (
              <Pressable
                key={accent.key}
                onPress={() => onUpdate({ accent: accent.key })}
                onPressIn={() => setPressedAccent(accent.key)}
                onPressOut={() => setPressedAccent(null)}
                accessibilityRole="radio"
                accessibilityLabel={`포인트 색상 ${accent.label}`}
                accessibilityState={{ selected }}
                style={styles.swatchCell}
              >
                <View
                  style={[
                    styles.swatchRing,
                    {
                      borderColor: selected ? swatchColor(accent.key) : 'transparent',
                      opacity: pressedAccent === accent.key ? 0.6 : 1,
                    },
                  ]}
                >
                  <View
                    style={[styles.swatch, { backgroundColor: swatchColor(accent.key) }]}
                  />
                </View>
              </Pressable>
            );
          })}
        </View>
        <Text style={[styles.caption, { color: colors.tertiaryLabel }]}>
          고른 색이 + 버튼, 스위치, 오늘 표시 점에 바로 적용돼요.
        </Text>
      </View>

      <View style={[styles.divider, { backgroundColor: colors.separator }]} />

      {/* 테마 */}
      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.secondaryLabel }]}>테마</Text>
        <View style={styles.themeRow}>
          {THEME_MODE_OPTIONS.map((option) => {
            const selected = option.key === settings.themeMode;
            return (
              <Pressable
                key={option.key}
                onPress={() => onUpdate({ themeMode: option.key })}
                accessibilityRole="radio"
                accessibilityLabel={`테마 ${option.label}`}
                accessibilityState={{ selected }}
                style={({ pressed }) => [
                  styles.themeButton,
                  {
                    backgroundColor: selected ? colors.label : colors.fill,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.themeButtonText,
                    {
                      color: selected ? colors.background : colors.secondaryLabel,
                      fontWeight: selected ? '700' : '600',
                    },
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={[styles.divider, { backgroundColor: colors.separator }]} />

      {/* 햅틱 */}
      <View style={styles.row}>
        <View style={styles.rowText}>
          <Text style={[styles.rowTitle, { color: colors.label }]}>햅틱 진동</Text>
          <Text style={[styles.rowCaption, { color: colors.secondaryLabel }]}>
            터치 시 진동 효과를 받을 수 있어요
          </Text>
        </View>
        <Switch
          value={settings.haptics}
          onValueChange={(value) => onUpdate({ haptics: value })}
          trackColor={{ false: colors.track, true: colors.tint }}
          thumbColor="#FFFFFF"
          ios_backgroundColor={colors.track}
        />
      </View>

      <View style={[styles.divider, { backgroundColor: colors.separator }]} />

      {/* 버전 */}
      <View style={styles.row}>
        <Text style={[styles.rowTitle, { color: colors.label }]}>버전 정보</Text>
        <Text style={[styles.version, { color: colors.secondaryLabel }]}>v{APP_VERSION}</Text>
      </View>

      <Text style={[styles.footer, { color: colors.tertiaryLabel }]}>
        색상과 테마는 이 기기에 저장돼요.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 10,
  },
  header: {
    paddingTop: 8,
    paddingBottom: 22,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -1.1,
  },
  section: {
    gap: 10,
    paddingBottom: 18,
  },
  sectionLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  swatchGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 6,
  },
  swatchCell: {
    width: '16.666%',
    alignItems: 'center',
    paddingVertical: 3,
  },
  swatchRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  caption: {
    fontSize: 11.5,
    fontWeight: '500',
    lineHeight: 16,
  },
  themeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  themeButton: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeButtonText: {
    fontSize: 14,
    letterSpacing: -0.2,
    lineHeight: 19,
    textAlign: 'center',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 15,
  },
  rowText: {
    flex: 1,
    gap: 3,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  rowCaption: {
    fontSize: 12,
    fontWeight: '500',
  },
  version: {
    fontSize: 12.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  footer: {
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 26,
  },
});

import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import appConfig from '../../app.json';
import { DEFAULT_ROUTINE_SEEDS } from '../constants/routines';
import { THEME_MODE_OPTIONS, type AppSettings } from '../storage/appSettings';
import { SCREEN_PADDING, useTheme } from '../theme';

interface SettingsScreenProps {
  settings: AppSettings;
  /** 플로팅 탭바·+ 버튼에 가리지 않도록 주는 아래 여백 */
  bottomPadding: number;
  onUpdate: (patch: Partial<AppSettings>) => void;
  /** 테스트용 루틴 30개로 갈아 끼우기 — 확인 창 없이 바로 (brief 요청) */
  onFillTestRoutines: () => void;
}

const APP_VERSION = appConfig.expo.version;

/**
 * 설정 화면 — 제목·구역 라벨만 있는 미니멀 구성.
 *
 *  - 테마: 시스템 · 라이트 · 다크 — 고르는 즉시 화면 색이 바뀐다.
 *  - 햅틱: 체크할 때 가볍게 울리는 진동.
 *  - 테스트: 루틴 30개를 한 번에 채우는 버튼 (위젯이 꽉 찼는지 바로 확인할 때)
 * 두 값은 AsyncStorage에 저장돼 앱을 다시 켜도 유지된다.
 * 포인트 컬러는 아이콘의 파랑으로 고정이라 여기서 고를 것이 없다.
 */
export function SettingsScreen({
  settings,
  bottomPadding,
  onUpdate,
  onFillTestRoutines,
}: SettingsScreenProps) {
  const { colors } = useTheme();
  const [filledMessage, setFilledMessage] = useState(false);

  // 버튼을 누른 뒤 잠깐만 안내를 보여 준다.
  useEffect(() => {
    if (!filledMessage) return;
    const timer = setTimeout(() => setFilledMessage(false), 2200);
    return () => clearTimeout(timer);
  }, [filledMessage]);

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.label }]}>설정</Text>
      </View>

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

      {/* 테스트용 루틴 채우기 */}
      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.secondaryLabel }]}>테스트</Text>
        <Text style={[styles.sectionCaption, { color: colors.tertiaryLabel }]}>
          위젯에 루틴이 꽉 찼는지 바로 보려면 아래 버튼을 누르세요. 기존 루틴과 체크 기록은
          테스트용 {DEFAULT_ROUTINE_SEEDS.length}개로 갈아 끼워져요.
        </Text>
        <Pressable
          onPress={() => {
            onFillTestRoutines();
            setFilledMessage(true);
          }}
          accessibilityRole="button"
          accessibilityLabel={`테스트용 루틴 ${DEFAULT_ROUTINE_SEEDS.length}개 채우기`}
          style={({ pressed }) => [
            styles.testButton,
            { backgroundColor: colors.fill, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Text style={[styles.testButtonText, { color: colors.label }]}>
            테스트용 루틴 {DEFAULT_ROUTINE_SEEDS.length}개 채우기
          </Text>
        </Pressable>
        {filledMessage ? (
          <Text style={[styles.filledMessage, { color: colors.tint }]}>
            테스트용 루틴 {DEFAULT_ROUTINE_SEEDS.length}개로 채웠어요
          </Text>
        ) : null}
      </View>

      <View style={[styles.divider, { backgroundColor: colors.separator }]} />

      {/* 버전 */}
      <View style={styles.row}>
        <Text style={[styles.rowTitle, { color: colors.label }]}>버전 정보</Text>
        <Text style={[styles.version, { color: colors.secondaryLabel }]}>v{APP_VERSION}</Text>
      </View>

      <Text style={[styles.footer, { color: colors.tertiaryLabel }]}>
        테마 설정은 이 기기에 저장돼요.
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
  sectionCaption: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 17,
  },
  testButton: {
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  testButtonText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  filledMessage: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
});

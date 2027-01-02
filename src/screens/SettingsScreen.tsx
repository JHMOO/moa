import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import appConfig from '../../app.json';
import { MoaWidget } from '../../modules/moa-widget';
import { BottomSheet } from '../components/BottomSheet';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  FieldLabel,
  FormCard,
  FormHint,
  FormRow,
  FormSection,
  FormSwitch,
  GroupSeparator,
  RowSeparator,
  formStyles,
} from '../components/FormParts';
import { ScreenHeader } from '../components/ScreenHeader';
import { SegmentedControl } from '../components/SegmentedControl';
import { emojiFont } from '../constants/emojiFont';
import { withAlpha } from '../constants/emojiPalette';
import { DEFAULT_ROUTINE_SEEDS } from '../constants/routines';
import type { PersistedState, Routine } from '../models/types';
import {
  ROUTINE_LAYOUT_OPTIONS,
  THEME_MODE_OPTIONS,
  type AppSettings,
  type RoutineLayout,
} from '../storage/appSettings';
import { exportBackup, pickBackup } from '../storage/backup';
import { healthDebugLine, isHealthUsable } from '../storage/health';
import { requestHealthWriteAccessDetail } from '../storage/healthWrite';
import { SPACE, useTheme, type ThemeColors } from '../theme';
import {
  HEALTH_SYNC_TYPES,
  formatAmount,
  healthAmountFor,
  healthSyncConflict,
  healthSyncInfo,
  healthSyncNeedsRoutine,
  healthSyncSubtitle,
  mergeLegacyHealthWrite,
  toggleSyncRoutine,
  type HealthSyncItem,
  type HealthSyncType,
} from '../utils/healthSync';

type SettingsPatch = Partial<AppSettings> | ((previous: AppSettings) => Partial<AppSettings>);

interface SettingsScreenProps {
  settings: AppSettings;
  /** 플로팅 탭바·+ 버튼에 가리지 않도록 주는 아래 여백 */
  bottomPadding: number;
  onUpdate: (patch: SettingsPatch) => void;
  /** 지금 루틴 — 건강 앱 연동에 연결할 루틴 고르기 */
  routines: readonly Routine[];
  /** 루틴의 '한 번에' 양·단위 바꾸기 (건강 앱 연동 시트에서 양을 정할 때) */
  onSetRoutineAmount: (routineId: string, amount: number, unit: string) => void;
  /** 테스트용 루틴 30개로 갈아 끼우기 — 확인 창 없이 바로 (brief 요청) */
  onFillTestRoutines: () => void;
  /** 내보낼 지금 상태 (루틴 + 체크 기록) */
  backupState: PersistedState | null;
  /** 불러온 백업으로 통째로 바꾸기 */
  onRestoreBackup: (state: PersistedState) => void;
}

const APP_VERSION = appConfig.expo.version;
/** 지금 설치된 빌드 표시 (점검용) */
const BUILD_MARK = '[앱 w69]';

/** 점검용: 앱이 쓴 위젯 데이터와 위젯이 마지막으로 읽은 내용 */
function readWidgetDebug(): string {
  try {
    return `${BUILD_MARK} ${healthDebugLine()}\n${MoaWidget?.debugInfo?.() ?? '위젯 정보 없음'}`;
  } catch {
    return `${BUILD_MARK} 위젯 정보를 읽지 못했어요`;
  }
}

function backupDateLabel(at: number): string {
  const date = new Date(at);
  return `마지막 ${date.getMonth() + 1}월 ${date.getDate()}일`;
}

/**
 * 설정 화면 — 모아 스타일 (2027-01-02 사용자 승인 시안 · 여백은 루틴 수정과 같은 SPACE).
 *
 *   화면: 테마 [시스템|라이트|다크] · 루틴 보기(카드/리스트 타일)
 *   느낌: 햅틱 진동
 *   건강 앱 연동 › 기록 보내기: 물 · 카페인 · 마음챙김 (누르면 연결할 루틴·한 번에 양 시트)
 *   백업: 내보내기 · 불러오기 (마지막 내보낸 날)
 *   정보: 버전 · 개발자 정보(펼치면 위젯 점검 · 테스트 루틴 채우기)
 */
export function SettingsScreen({
  settings,
  bottomPadding,
  onUpdate,
  routines,
  onSetRoutineAmount,
  onFillTestRoutines,
  backupState,
  onRestoreBackup,
}: SettingsScreenProps) {
  const { colors } = useTheme();
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [pendingRestore, setPendingRestore] = useState<{
    state: PersistedState;
    legacyWaterRoutineIds: string[];
  } | null>(null);
  const [debugOpen, setDebugOpen] = useState(false);
  const [filledMessage, setFilledMessage] = useState(false);
  const showHealth = useMemo(() => isHealthUsable(), []);
  const [syncSheet, setSyncSheet] = useState<HealthSyncType | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    if (!backupMessage) return;
    const timer = setTimeout(() => setBackupMessage(null), 2600);
    return () => clearTimeout(timer);
  }, [backupMessage]);

  // 버튼을 누른 뒤 잠깐만 안내를 보여 준다.
  useEffect(() => {
    if (!filledMessage) return;
    const timer = setTimeout(() => setFilledMessage(false), 2200);
    return () => clearTimeout(timer);
  }, [filledMessage]);

  const handleExport = async () => {
    if (!backupState) return;
    try {
      await exportBackup(backupState);
      onUpdate({ lastBackupAt: Date.now() });
    } catch (error) {
      console.warn('[backup] 내보내기 실패', error);
      setBackupMessage('백업 파일을 만들지 못했어요');
    }
  };

  const handleImport = async () => {
    try {
      const result = await pickBackup();
      if (result.ok)
        setPendingRestore({
          state: result.state,
          legacyWaterRoutineIds: result.legacyWaterRoutineIds,
        });
      else if (result.reason === 'invalid') setBackupMessage('모아 백업 파일이 아니에요');
      else if (result.reason === 'newer')
        setBackupMessage('더 새 버전 앱에서 만든 백업이에요. 앱을 업데이트한 뒤 불러와 주세요');
    } catch (error) {
      console.warn('[backup] 불러오기 실패', error);
      setBackupMessage('파일을 열지 못했어요');
    }
  };

  /** 항목 하나를 바꾼다 (앞 값에 기대어) */
  const updateSync = (type: HealthSyncType, change: (item: HealthSyncItem) => HealthSyncItem) => {
    onUpdate((previous) => ({
      healthSync: { ...previous.healthSync, [type]: change(previous.healthSync[type]) },
    }));
  };

  /** 스위치 — 켤 때 그 항목의 쓰기 권한을 묻고, 연결한 루틴이 없으면 고르는 시트를 연다 */
  const toggleSync = (type: HealthSyncType, on: boolean) => {
    setSyncError(null);
    updateSync(type, (item) => ({ ...item, enabled: on }));
    if (!on) return;
    if (settings.healthSync[type].routineIds.length === 0) setSyncSheet(type);
    const enabled = HEALTH_SYNC_TYPES.map(({ key }) => key).filter(
      (key) => key === type || settings.healthSync[key].enabled,
    );
    void requestHealthWriteAccessDetail(enabled).then((result) => {
      if (result === 'ok') return;
      updateSync(type, (item) => ({ ...item, enabled: false }));
      setSyncSheet(null);
      setSyncError(`건강 앱에 쓸 수 없어요: ${result}`);
    });
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
      showsVerticalScrollIndicator={false}
    >
      <ScreenHeader eyebrow="모아" title="설정" />

      {/* 화면 */}
      <FormSection title="화면" first>
        <FormCard>
          <FormRow
            title="테마"
            right={
              <View style={styles.themeSegment}>
                <SegmentedControl
                  segments={THEME_MODE_OPTIONS}
                  value={settings.themeMode}
                  onChange={(themeMode) => onUpdate({ themeMode })}
                />
              </View>
            }
          />
          <RowSeparator />
          <View style={styles.cardBlock}>
            <FieldLabel>루틴 보기</FieldLabel>
            <View style={styles.tileRow}>
              {ROUTINE_LAYOUT_OPTIONS.map((option) => (
                <LayoutTile
                  key={option.key}
                  layout={option.key}
                  label={option.label}
                  selected={option.key === settings.routineLayout}
                  onPress={() => onUpdate({ routineLayout: option.key })}
                  colors={colors}
                />
              ))}
            </View>
          </View>
        </FormCard>
      </FormSection>

      {/* 느낌 */}
      <FormSection title="느낌">
        <FormCard>
          <FormRow
            title="햅틱 진동"
            subtitle="체크할 때 톡 하고 울려요"
            right={
              <FormSwitch
                value={settings.haptics}
                onValueChange={(haptics) => onUpdate({ haptics })}
                accessibilityLabel="햅틱 진동"
              />
            }
          />
        </FormCard>
      </FormSection>

      {/* 건강 앱 연동 — 기록 보내기 */}
      {showHealth ? (
        <FormSection title="건강 앱 연동" right="기록 보내기">
          <FormCard>
            {HEALTH_SYNC_TYPES.map((info, index) => {
              const item = settings.healthSync[info.key];
              return (
                <View key={info.key}>
                  {index > 0 ? <RowSeparator /> : null}
                  <FormRow
                    title={info.label}
                    subtitle={healthSyncSubtitle(info.key, item, routines)}
                    subtitleColor={
                      healthSyncNeedsRoutine(item, routines)
                        ? colors.warning
                        : item.enabled
                          ? colors.secondaryLabel
                          : colors.tertiaryLabel
                    }
                    onPress={() => {
                      setSyncError(null);
                      setSyncSheet(info.key);
                    }}
                    accessibilityLabel={`${info.label} 기록 보내기 설정`}
                    left={
                      <View
                        style={[styles.iconTile, { backgroundColor: withAlpha(info.color, 0.18) }]}
                      >
                        <Text style={[styles.iconEmoji, emojiFont()]}>{info.emoji}</Text>
                      </View>
                    }
                    right={
                      <FormSwitch
                        value={item.enabled}
                        onValueChange={(on) => toggleSync(info.key, on)}
                        accessibilityLabel={`${info.label} 기록 보내기`}
                      />
                    }
                  />
                </View>
              );
            })}
          </FormCard>
          <View style={styles.footnote}>
            {syncError ? (
              <FormHint color={colors.danger}>{syncError}</FormHint>
            ) : (
              <FormHint>체크할 때마다 한 번 양만큼 건강 앱에 기록, 체크를 풀면 지워요.</FormHint>
            )}
          </View>
        </FormSection>
      ) : null}

      {/* 백업 */}
      <FormSection
        title="백업"
        right={settings.lastBackupAt ? backupDateLabel(settings.lastBackupAt) : null}
      >
        <FormCard padded>
          <View style={styles.backupTitleRow}>
            <Text style={[styles.backupIcon, emojiFont()]}>💻</Text>
            <Text style={[styles.backupTitle, { color: colors.label }]}>이 기기에만 저장돼요</Text>
          </View>
          <Text style={[styles.backupBody, { color: colors.secondaryLabel }]}>
            폰을 바꾸거나 앱을 지우기 전에 백업 파일을 드라이브나 메일로 저장해 두세요.
          </Text>
          <View style={styles.tileRow}>
            <Pressable
              onPress={handleExport}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.pillButton,
                { backgroundColor: colors.label, opacity: pressed ? 0.8 : 1 },
              ]}
            >
              <Text style={[styles.pillText, { color: colors.background }]}>내보내기</Text>
            </Pressable>
            <Pressable
              onPress={handleImport}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.pillButton,
                { backgroundColor: colors.fill, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Text style={[styles.pillText, { color: colors.label }]}>불러오기</Text>
            </Pressable>
          </View>
          {backupMessage ? (
            <View style={styles.messageGap}>
              <FormHint color={colors.tint}>{backupMessage}</FormHint>
            </View>
          ) : null}
        </FormCard>
      </FormSection>

      {/* 정보 */}
      <FormSection title="정보">
        <FormCard>
          <FormRow title="버전" value={APP_VERSION} />
          <RowSeparator />
          <Pressable
            onPress={() => setDebugOpen((open) => !open)}
            accessibilityRole="button"
            accessibilityState={{ expanded: debugOpen }}
            style={({ pressed }) => [styles.debugRow, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Text style={[styles.rowTitle, { color: colors.label }]}>개발자 정보</Text>
            <View style={styles.flex} />
            <Text style={[styles.buildMark, { color: colors.tertiaryLabel }]}>{BUILD_MARK}</Text>
            <Ionicons
              name={debugOpen ? 'chevron-down' : 'chevron-forward'}
              size={16}
              color={colors.tertiaryLabel}
            />
          </Pressable>
          {debugOpen ? (
            <View style={[formStyles.insetX, formStyles.insetBottom]}>
              <Text selectable style={[styles.debugText, { color: colors.tertiaryLabel }]}>
                {readWidgetDebug()}
              </Text>
              <GroupSeparator />
              <FieldLabel>테스트</FieldLabel>
              <FormHint>
                위젯에 루틴이 꽉 찼는지 바로 보려면 아래 버튼을 누르세요. 기존 루틴과 체크 기록은
                테스트용 {DEFAULT_ROUTINE_SEEDS.length}개로 갈아 끼워져요.
              </FormHint>
              <Pressable
                onPress={() => {
                  onFillTestRoutines();
                  setFilledMessage(true);
                }}
                accessibilityRole="button"
                accessibilityLabel={`테스트용 루틴 ${DEFAULT_ROUTINE_SEEDS.length}개 채우기`}
                style={({ pressed }) => [
                  styles.pillButton,
                  styles.testButton,
                  { backgroundColor: colors.fill, opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <Text style={[styles.pillText, { color: colors.label }]}>
                  테스트용 루틴 {DEFAULT_ROUTINE_SEEDS.length}개 채우기
                </Text>
              </Pressable>
              {filledMessage ? (
                <View style={styles.messageGap}>
                  <FormHint color={colors.tint}>
                    테스트용 루틴 {DEFAULT_ROUTINE_SEEDS.length}개로 채웠어요
                  </FormHint>
                </View>
              ) : null}
            </View>
          ) : null}
        </FormCard>
      </FormSection>

      {syncSheet ? (
        <HealthSyncSheet
          key={syncSheet}
          type={syncSheet}
          item={settings.healthSync[syncSheet]}
          routines={routines}
          onClose={(next, amounts) => {
            for (const [routineId, amount] of Object.entries(amounts)) {
              onSetRoutineAmount(routineId, amount, healthSyncInfo(syncSheet).unit);
            }
            updateSync(syncSheet, () => next);
            setSyncSheet(null);
          }}
        />
      ) : null}

      <ConfirmDialog
        visible={pendingRestore !== null}
        title="백업으로 바꿀까요?"
        message={
          pendingRestore
            ? `백업의 루틴 ${pendingRestore.state.routines.length}개와 기록으로 지금 데이터를 바꿔요. 지금 데이터는 사라져요.`
            : undefined
        }
        confirmLabel="불러오기"
        onConfirm={() => {
          if (pendingRestore) {
            onRestoreBackup(pendingRestore.state);
            const legacy = pendingRestore.legacyWaterRoutineIds;
            // 예전 백업의 '체크할 때 물 기록' 루틴은 건강 앱 연동 › 물로 옮긴다
            if (legacy.length > 0)
              onUpdate((previous) => ({
                healthSync: mergeLegacyHealthWrite(previous.healthSync, legacy),
              }));
          }
          setPendingRestore(null);
          setBackupMessage('백업을 불러왔어요');
        }}
        onCancel={() => setPendingRestore(null)}
      />
    </ScrollView>
  );
}

/** 루틴 보기 타일 — 작은 그림 + 이름, 고르면 포인트 색 테두리와 체크 */
function LayoutTile({
  layout,
  label,
  selected,
  onPress,
  colors,
}: {
  layout: RoutineLayout;
  label: string;
  selected: boolean;
  onPress: () => void;
  colors: ThemeColors;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={`루틴 보기 ${label}`}
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.tile,
        {
          backgroundColor: selected ? colors.tintSoft : colors.background,
          borderColor: selected ? colors.tint : 'transparent',
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      {layout === 'card' ? (
        <View style={styles.tileCards}>
          {[0, 1, 2].map((index) => (
            <View
              key={index}
              style={[styles.tileCard, { backgroundColor: index === 0 ? '#F5A623' : colors.fill }]}
            />
          ))}
        </View>
      ) : (
        <View style={styles.tileLines}>
          {[0, 1, 2].map((index) => (
            <View key={index} style={[styles.tileLine, { backgroundColor: colors.fill }]} />
          ))}
        </View>
      )}
      <Text style={[styles.tileLabel, { color: selected ? colors.tint : colors.secondaryLabel }]}>
        {label}
      </Text>
      {selected ? (
        <View style={[styles.tileCheck, { backgroundColor: colors.tint }]}>
          <Ionicons name="checkmark" size={11} color={colors.onTint} />
        </View>
      ) : null}
    </Pressable>
  );
}

/**
 * 건강 앱 연동 항목 시트 — 연결할 루틴(여러 개) + 한 번에 양.
 * 양은 루틴의 '한 번에' 값을 쓴다. 단위가 맞지 않거나 양이 없는 루틴은 여기서 정하고,
 * 닫을 때(완료·바깥 누르기) 루틴에 저장한다. 같은 것으로 자동 완료하는 루틴은 고를 수 없다.
 */
function HealthSyncSheet({
  type,
  item,
  routines,
  onClose,
}: {
  type: HealthSyncType;
  item: HealthSyncItem;
  routines: readonly Routine[];
  onClose: (next: HealthSyncItem, amounts: Record<string, number>) => void;
}) {
  const { colors } = useTheme();
  const info = healthSyncInfo(type);
  const [draft, setDraft] = useState<HealthSyncItem>(item);
  /** 양을 새로 정한 루틴 (닫을 때 루틴에 저장) */
  const [amounts, setAmounts] = useState<Record<string, number>>({});

  const linked = routines.filter((routine) => draft.routineIds.includes(routine.id));
  const conflicts = routines
    .map((routine) => healthSyncConflict(type, routine))
    .filter((reason): reason is string => reason !== null);

  const changeAmount = (routineId: string, current: number, direction: 1 | -1) => {
    const next = Math.max(info.min, Math.min(info.max, current + info.step * direction));
    setAmounts((previous) => ({ ...previous, [routineId]: next }));
  };

  /** 닫을 때 — 양이 없거나 단위가 맞지 않는 연결 루틴은 보이는 값(기본값 또는 고친 값)을 루틴에 저장 */
  const finish = () => {
    const toSave: Record<string, number> = {};
    for (const routine of linked) {
      const pending = amounts[routine.id];
      if (pending !== undefined) toSave[routine.id] = pending;
      else if (healthAmountFor(type, routine) === null) toSave[routine.id] = info.defaultAmount;
    }
    onClose(draft, toSave);
  };

  return (
    <BottomSheet title={info.label} onClose={finish}>
      <FieldLabel>연결할 루틴</FieldLabel>
      {routines.length === 0 ? (
        <FormHint>루틴을 먼저 만들어 주세요.</FormHint>
      ) : (
        <View style={styles.chipWrap}>
          {routines.map((routine) => {
            const selected = draft.routineIds.includes(routine.id);
            const blocked = healthSyncConflict(type, routine) !== null;
            return (
              <Pressable
                key={routine.id}
                onPress={() => setDraft((current) => toggleSyncRoutine(current, routine.id))}
                disabled={blocked && !selected}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected, disabled: blocked && !selected }}
                style={({ pressed }) => [
                  styles.routineChip,
                  {
                    backgroundColor: selected ? colors.tintSoft : colors.fill,
                    borderColor: selected ? colors.tint : 'transparent',
                    opacity: blocked && !selected ? 0.4 : pressed ? 0.7 : 1,
                  },
                ]}
              >
                <Text style={[styles.chipEmoji, emojiFont()]}>{routine.emoji}</Text>
                <Text numberOfLines={1} style={[styles.chipText, { color: colors.label }]}>
                  {routine.title}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {conflicts.length > 0 ? (
        <View style={styles.messageGap}>
          <FormHint>
            {info.label}로 자동 완료하는 루틴은 고를 수 없어요 (같은 기록을 두 번 세게 돼요).
          </FormHint>
        </View>
      ) : null}

      {linked.length > 0 ? (
        <>
          <GroupSeparator />
          <FieldLabel>한 번에</FieldLabel>
          <View style={styles.amountList}>
            {linked.map((routine) => {
              const own = healthAmountFor(type, routine);
              const pending = amounts[routine.id];
              if (own !== null && pending === undefined) {
                return (
                  <View key={routine.id} style={styles.amountLine}>
                    <Text style={[styles.amountBig, { color: colors.label }]}>
                      {formatAmount(own, info.unit)}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.amountCaption, { color: colors.tertiaryLabel }]}
                    >
                      {linked.length > 1 ? `${routine.title} · ` : ''}루틴의 ‘한 번에’ 값을 써요
                    </Text>
                  </View>
                );
              }
              const value = pending ?? info.defaultAmount;
              return (
                <View key={routine.id} style={styles.amountEdit}>
                  {linked.length > 1 ? (
                    <Text numberOfLines={1} style={[styles.amountName, { color: colors.label }]}>
                      {routine.title}
                    </Text>
                  ) : null}
                  <View style={styles.stepperRow}>
                    <SheetStep
                      icon="remove"
                      disabled={value <= info.min}
                      onPress={() => changeAmount(routine.id, value, -1)}
                      colors={colors}
                    />
                    <Text style={[styles.amountBig, styles.amountCenter, { color: colors.label }]}>
                      {formatAmount(value, info.unit)}
                    </Text>
                    <SheetStep
                      icon="add"
                      disabled={value >= info.max}
                      onPress={() => changeAmount(routine.id, value, 1)}
                      colors={colors}
                    />
                  </View>
                  <FormHint>
                    {routine.unit && routine.unit !== info.unit
                      ? `지금 단위(${routine.unit})는 ${info.label}에 쓸 수 없어요. 완료를 누르면 루틴의 ‘한 번에’가 ${formatAmount(value, info.unit)}로 바뀌어요.`
                      : `완료를 누르면 루틴의 ‘한 번에’가 ${formatAmount(value, info.unit)}로 정해져요.`}
                  </FormHint>
                </View>
              );
            })}
          </View>
        </>
      ) : null}
      <View style={styles.sheetFoot}>
        <FormHint>체크할 때마다 한 번 양만큼 건강 앱에 기록, 체크를 풀면 지워요.</FormHint>
      </View>
    </BottomSheet>
  );
}

function SheetStep({
  icon,
  disabled,
  onPress,
  colors,
}: {
  icon: 'add' | 'remove';
  disabled: boolean;
  onPress: () => void;
  colors: ThemeColors;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={icon === 'add' ? '한 번에 양 늘리기' : '한 번에 양 줄이기'}
      style={({ pressed }) => [
        styles.stepButton,
        { backgroundColor: colors.fill, opacity: disabled ? 0.35 : pressed ? 0.6 : 1 },
      ]}
    >
      <Ionicons name={icon} size={18} color={colors.label} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    paddingHorizontal: SPACE.screen,
    paddingTop: 10,
  },
  themeSegment: { width: 188 },
  cardBlock: {
    padding: SPACE.cardInset,
  },
  tileRow: {
    flexDirection: 'row',
    gap: SPACE.gap,
  },
  tile: {
    flex: 1,
    height: 76,
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 12,
    justifyContent: 'space-between',
  },
  tileCards: {
    flexDirection: 'row',
    gap: 4,
  },
  tileCard: {
    width: 20,
    height: 20,
    borderRadius: 5,
  },
  tileLines: { gap: 3 },
  tileLine: {
    width: 60,
    height: 5,
    borderRadius: 2.5,
  },
  tileLabel: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  tileCheck: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconEmoji: {
    fontSize: 22,
    lineHeight: 28,
  },
  footnote: {
    marginTop: SPACE.labelToControl,
    paddingHorizontal: SPACE.cardInset,
  },
  backupTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.gap,
  },
  backupIcon: {
    fontSize: 24,
    lineHeight: 30,
  },
  backupTitle: {
    fontSize: 15.5,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  backupBody: {
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 19,
    marginTop: SPACE.labelToControl,
    marginBottom: SPACE.group,
  },
  pillButton: {
    flex: 1,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: {
    fontSize: 14.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  testButton: {
    flex: 0,
    marginTop: SPACE.labelToControl,
  },
  messageGap: {
    marginTop: SPACE.labelToControl,
  },
  debugRow: {
    height: SPACE.row,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.cell,
    paddingHorizontal: SPACE.cardInset,
  },
  rowTitle: {
    fontSize: 15.5,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  buildMark: {
    fontSize: 13,
    fontWeight: '500',
  },
  debugText: {
    fontSize: 10,
    lineHeight: 14,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.cell,
  },
  routineChip: {
    maxWidth: '100%',
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.cell,
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: 1.5,
  },
  chipEmoji: {
    fontSize: 17,
    lineHeight: 22,
  },
  chipText: {
    flexShrink: 1,
    fontSize: 13.5,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  amountList: { gap: SPACE.group },
  amountLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: SPACE.gap,
  },
  amountEdit: { gap: SPACE.labelToControl },
  amountName: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  amountBig: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  amountCenter: {
    flex: 1,
    textAlign: 'center',
  },
  amountCaption: {
    flexShrink: 1,
    fontSize: 12,
    fontWeight: '500',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.gap,
  },
  stepButton: {
    width: 40,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetFoot: {
    marginTop: SPACE.group,
  },
});

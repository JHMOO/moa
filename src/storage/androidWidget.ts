import * as FileSystem from 'expo-file-system/legacy';
import { NativeModules, Platform } from 'react-native';

import type { WidgetSnapshot } from './widgetSnapshot';

/**
 * 안드로이드 홈 화면 위젯과 앱 사이의 데이터 통로.
 *
 * 위젯(AppWidgetProvider, Kotlin)은 React Native 런타임 밖에서 돈다.
 * 그래서 두 방향 모두 "앱 전용 저장소의 작은 JSON 파일"로 주고받는다.
 *
 *   앱 → 위젯 : filesDir/widget/snapshot.json  (위젯 스냅샷 v3 그대로)
 *   위젯 → 앱 : filesDir/widget/pending.json   (위젯에서 누른 체크 기록)
 *
 * `expo-file-system` 의 documentDirectory 는 안드로이드에서 `context.filesDir` 이므로
 * 위젯의 `File(context.filesDir, "widget/...")` 과 같은 파일이다.
 *
 * 위 파일들은 위젯 네이티브 코드가 들어 있는 빌드(APK/AAB)에서만 쓴다.
 * Expo Go(iOS·안드로이드)에는 위젯 코드가 없으므로 `NativeModules.RoutineWidget` 이 없고,
 * 이 모듈의 모든 함수는 조용히 아무 일도 하지 않는다 (기존 앱 동작은 그대로).
 */

const WIDGET_FOLDER = 'widget';
const SNAPSHOT_FILE = 'snapshot.json';
const PENDING_FILE = 'pending.json';

/** 위젯 새로고침용 네이티브 모듈 (RoutineWidgetModule.kt) */
interface RoutineWidgetNativeModule {
  refreshWidgets?: () => void;
}

function resolveNativeModule(): RoutineWidgetNativeModule | null {
  if (Platform.OS !== 'android') return null;
  try {
    const modules = NativeModules as Record<string, unknown>;
    const found = modules.RoutineWidget;
    if (found && typeof found === 'object') {
      return found as RoutineWidgetNativeModule;
    }
  } catch (error) {
    // 브리지가 없는 환경(웹 등)은 위젯도 없다.
  }
  return null;
}

const nativeModule = resolveNativeModule();

/** 이 기기에 안드로이드 위젯이 실제로 들어 있는지 (Expo Go·iOS 에서는 false) */
export const isAndroidWidgetAvailable = nativeModule !== null;

/** 위젯에서 누른 체크 한 건 */
export interface WidgetToggle {
  routineId: string;
  /** `YYYY-MM-DD` */
  dateKey: string;
  /** true = 완료, false = 해제 */
  done: boolean;
  /** 위젯에서 누른 시각 (epoch ms) */
  at: number;
}

let folderReady = false;

async function ensureFolder(): Promise<string | null> {
  const base = FileSystem.documentDirectory;
  if (!base) return null;
  const folder = `${base}${WIDGET_FOLDER}/`;
  if (folderReady) return folder;
  try {
    const info = await FileSystem.getInfoAsync(folder);
    if (!info.exists) {
      await FileSystem.makeDirectoryAsync(folder, { intermediates: true });
    }
    folderReady = true;
    return folder;
  } catch (error) {
    console.warn('[widget] 위젯 폴더를 만들지 못했습니다.', error);
    return null;
  }
}

function requestWidgetRefresh(): void {
  try {
    nativeModule?.refreshWidgets?.();
  } catch (error) {
    // 새로고침 실패는 위젯이 다음 갱신(30분·날짜 변경·탭)에 스스로 따라잡는다.
  }
}

/**
 * 위젯이 읽을 스냅샷을 파일로 쓴다. 쓴 직후 홈 화면 위젯을 바로 다시 그린다.
 * 위젯이 없는 환경에서는 아무 일도 하지 않는다.
 */
export async function pushWidgetSnapshot(snapshot: WidgetSnapshot): Promise<void> {
  if (!nativeModule) return;
  const folder = await ensureFolder();
  if (!folder) return;
  try {
    await FileSystem.writeAsStringAsync(`${folder}${SNAPSHOT_FILE}`, JSON.stringify(snapshot));
    requestWidgetRefresh();
  } catch (error) {
    console.warn('[widget] 위젯 스냅샷을 쓰지 못했습니다.', error);
  }
}

function toToggle(value: unknown): WidgetToggle | null {
  if (typeof value !== 'object' || value === null) return null;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.routineId !== 'string' || candidate.routineId === '') return null;
  if (typeof candidate.dateKey !== 'string' || candidate.dateKey === '') return null;
  if (typeof candidate.done !== 'boolean') return null;
  return {
    routineId: candidate.routineId,
    dateKey: candidate.dateKey,
    done: candidate.done,
    at: typeof candidate.at === 'number' ? candidate.at : Date.now(),
  };
}

/**
 * 위젯에서 누른 체크를 모두 읽어 온다. 읽은 파일은 바로 지워서 같은 기록이
 * 두 번 적용되지 않게 한다. (위젯이 없으면 빈 배열)
 */
export async function drainWidgetToggles(): Promise<WidgetToggle[]> {
  if (!nativeModule) return [];
  const base = FileSystem.documentDirectory;
  if (!base) return [];

  const path = `${base}${WIDGET_FOLDER}/${PENDING_FILE}`;
  try {
    const info = await FileSystem.getInfoAsync(path);
    if (!info.exists) return [];

    const raw = await FileSystem.readAsStringAsync(path);
    await FileSystem.deleteAsync(path, { idempotent: true });

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(toToggle)
      .filter((toggle): toggle is WidgetToggle => toggle !== null);
  } catch (error) {
    console.warn('[widget] 위젯 체크를 읽지 못했습니다.', error);
    return [];
  }
}

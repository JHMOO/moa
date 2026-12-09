import * as FileSystem from 'expo-file-system/legacy';
import { NativeModules, Platform } from 'react-native';

import { MoaWidget } from '../../modules/moa-widget';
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

/**
 * iOS 홈 화면 위젯(WidgetKit) 브리지. App Group 을 쓸 수 있을 때만 잡는다.
 * 앱 → 위젯은 App Group 의 `widget_snapshot`, 위젯 → 앱은 `widget_pending.*` 키다.
 */
const iosWidget = (() => {
  if (Platform.OS !== 'ios' || !MoaWidget) return null;
  try {
    return MoaWidget.isAvailable() ? MoaWidget : null;
  } catch (error) {
    return null;
  }
})();

/** 이 기기에 iOS 위젯이 들어 있는지 */
export const isIOSWidgetAvailable = iosWidget !== null;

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
/**
 * 위젯 그리드가 높이에 맞춰 보여줄 만큼만 그리고 나머지는 '+N개 더 있어요'로 표시하므로,
 * 이 상한은 표시를 제한하지 않는 안전선이다. 개선안 3의 초대형 세로 위젯도 최대 45개
 * 안쪽이라 60이면 충분하고, 연간 데이터가 무한정 커지지 않게만 막는다.
 */
const IOS_STATS_MAX: Record<string, number> = { week: 60, month: 60, year: 60 };

function trimStats(stats: WidgetSnapshot['stats']): WidgetSnapshot['stats'] {
  const max = IOS_STATS_MAX[stats.period] ?? 18;
  if (!stats.allItems) return stats;
  // 위젯은 allItems 만 읽으므로 items(같은 내용의 앞부분)는 비워 크기를 줄인다.
  return { ...stats, items: [], allItems: stats.allItems.slice(0, max) };
}

function trimForIOS(snapshot: WidgetSnapshot): WidgetSnapshot {
  const periods = snapshot.periods
    ? Object.fromEntries(
        Object.entries(snapshot.periods).map(([key, value]) => [key, value && trimStats(value)]),
      )
    : undefined;
  return { ...snapshot, stats: trimStats(snapshot.stats), ...(periods ? { periods } : {}) };
}

/**
 * 마지막으로 보낸 스냅샷 (만든 시각은 빼고 비교한다).
 * 내용이 같으면 다시 쓰지 않는다 — iOS 는 쓸 때마다 위젯 전체를 다시 그리는데(reloadAllTimelines),
 * 위젯 새로고침에는 하루 횟수 제한이 있다. 위젯에서 체크가 들어오면(위젯이 파일을 직접 고쳤으므로) 비운다.
 */
let lastPushedKey: string | null = null;

function contentKey(snapshot: WidgetSnapshot): string {
  return JSON.stringify({ ...snapshot, generatedAt: 0 });
}

export async function pushWidgetSnapshot(snapshot: WidgetSnapshot): Promise<void> {
  if (iosWidget) {
    try {
      const trimmed = trimForIOS(snapshot);
      const key = contentKey(trimmed);
      if (key === lastPushedKey) return;
      iosWidget.setSnapshot(JSON.stringify(trimmed));
      lastPushedKey = key;
    } catch (error) {
      console.warn('[widget] iOS 위젯 스냅샷을 쓰지 못했습니다.', error);
    }
    return;
  }
  if (!nativeModule) return;
  const folder = await ensureFolder();
  if (!folder) return;
  try {
    const key = contentKey(snapshot);
    if (key === lastPushedKey) return;
    await FileSystem.writeAsStringAsync(`${folder}${SNAPSHOT_FILE}`, JSON.stringify(snapshot));
    lastPushedKey = key;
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

/** 처리 중인 위젯 체크 파일 이름 — `pending-<시각>.json` */
const CLAIMED_PATTERN = /^pending-\d+(?:-\d+)?\.json$/;
let claimSeq = 0;

function parseToggles(raw: string): WidgetToggle[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(toToggle).filter((toggle): toggle is WidgetToggle => toggle !== null);
  } catch (error) {
    console.warn('[widget] 위젯 체크 파일이 깨져 건너뜁니다.', error);
    return [];
  }
}

/**
 * 위젯에서 누른 체크를 모두 읽어 온다. (위젯이 없으면 빈 배열)
 *
 * 예전에는 `pending.json` 을 읽은 뒤 지웠는데, 그 사이에 위젯이 새 체크를 덧붙이면
 * 읽지도 않은 기록이 함께 지워졌다. 이제는 먼저 파일을 `pending-<시각>.json` 으로
 * **이름을 바꿔 가져온 뒤**(rename 은 원자적) 읽는다. 위젯은 그 뒤 새 `pending.json` 을
 * 만들어 쓰므로 어떤 체크도 사라지지 않는다. 앱이 도중에 꺼져 남은
 * `pending-*.json` 도 다음 실행 때 시간 순서대로 함께 처리한다.
 * (토글은 "완료/해제" 절대값이라 같은 기록이 두 번 들어와도 결과는 같다.)
 */
let drainInflight: Promise<WidgetToggle[]> | null = null;

/**
 * 동시에 두 번 불려도(앱 시작 + 포그라운드 복귀) 한 번만 읽는다.
 * 읽은 체크는 **먼저 부른 쪽에만** 돌려주고, 겹쳐 부른 쪽은 빈 배열을 받는다 —
 * 같은 체크를 두 곳에서 합치면 목표 횟수 루틴은 +1 이 두 번 들어간다.
 */
export function drainWidgetToggles(): Promise<WidgetToggle[]> {
  if (drainInflight) return drainInflight.then(() => []);
  const current = drainImpl()
    .then((toggles) => {
      // 위젯이 스냅샷 파일을 직접 고쳤으니, 다음 스냅샷은 내용이 같아도 다시 쓴다
      if (toggles.length > 0) lastPushedKey = null;
      return toggles;
    })
    .finally(() => {
      drainInflight = null;
    });
  drainInflight = current;
  return current;
}

async function drainImpl(): Promise<WidgetToggle[]> {
  if (iosWidget) {
    try {
      return parseToggles(iosWidget.drainPending()).sort((a, b) => a.at - b.at);
    } catch (error) {
      console.warn('[widget] iOS 위젯 체크를 읽지 못했습니다.', error);
      return [];
    }
  }
  if (!nativeModule) return [];
  const folder = await ensureFolder();
  if (!folder) return [];

  try {
    const pendingPath = `${folder}${PENDING_FILE}`;
    const info = await FileSystem.getInfoAsync(pendingPath);
    if (info.exists) {
      claimSeq += 1;
      await FileSystem.moveAsync({
        from: pendingPath,
        to: `${folder}pending-${Date.now()}-${claimSeq}.json`,
      });
    }

    const names = (await FileSystem.readDirectoryAsync(folder))
      .filter((name) => CLAIMED_PATTERN.test(name))
      .sort((a, b) => {
        const [, at = '0', as = '0'] = a.match(/^pending-(\d+)(?:-(\d+))?/) ?? [];
        const [, bt = '0', bs = '0'] = b.match(/^pending-(\d+)(?:-(\d+))?/) ?? [];
        return Number(at) - Number(bt) || Number(as) - Number(bs);
      });

    const toggles: WidgetToggle[] = [];
    for (const name of names) {
      const path = `${folder}${name}`;
      // 파일 하나를 못 읽어도 이미 읽은 다른 파일의 체크는 버리지 않는다 (그 파일은 이미 지웠다)
      try {
        const raw = await FileSystem.readAsStringAsync(path);
        await FileSystem.deleteAsync(path, { idempotent: true });
        toggles.push(...parseToggles(raw));
      } catch (error) {
        console.warn('[widget] 위젯 체크 파일 하나를 읽지 못해 다음에 다시 봅니다.', error);
      }
    }
    return toggles.filter(firstTime);
  } catch (error) {
    console.warn('[widget] 위젯 체크를 읽지 못했습니다.', error);
    return [];
  }
}

/**
 * 이번 실행에서 이미 합친 체크 — 파일 지우기가 실패해 같은 파일을 다음 drain 에서 다시 읽어도
 * 목표 횟수 루틴(+1)이 두 번 오르지 않게 한다. 위젯은 체크마다 누른 시각(ms)을 남기므로
 * (루틴 · 날짜 · 완료 · 시각)이 같으면 같은 체크다.
 */
const seenToggles = new Set<string>();

function firstTime(toggle: WidgetToggle): boolean {
  const key = `${toggle.routineId}|${toggle.dateKey}|${toggle.done ? 1 : 0}|${toggle.at}`;
  if (seenToggles.has(key)) return false;
  if (seenToggles.size > 500) seenToggles.clear();
  seenToggles.add(key);
  return true;
}

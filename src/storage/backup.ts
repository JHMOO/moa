import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import type { PersistedState } from '../models/types';
import { legacyHealthWriteIds } from '../utils/healthSync';
import { normalizeState } from './routineStorage';

/**
 * 백업 — 루틴과 체크 기록 전체를 JSON 파일 하나로 내보내고 다시 불러온다.
 * 앱을 지우거나 폰을 바꿔도 이 파일만 있으면 그대로 되살릴 수 있다.
 */
const BACKUP_KIND = 'moa-backup';
/** 이 앱이 읽을 수 있는 가장 높은 백업 형식 버전 — 형식을 바꾸면 올리고 아래에서 옮겨 읽는다 */
const BACKUP_VERSION = 1;

interface BackupFile {
  kind: typeof BACKUP_KIND;
  version: number;
  exportedAt: string;
  state: PersistedState;
}

function fileName(now: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `moa-backup-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}.json`;
}

/** 백업 파일을 만들어 공유 시트(드라이브·메일·파일 앱 저장)로 넘긴다 */
export async function exportBackup(state: PersistedState): Promise<void> {
  const now = new Date();
  const payload: BackupFile = {
    kind: BACKUP_KIND,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    state,
  };
  const uri = `${FileSystem.cacheDirectory}${fileName(now)}`;
  await FileSystem.writeAsStringAsync(uri, JSON.stringify(payload));
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('이 기기에서는 공유를 쓸 수 없어요.');
  }
  await Sharing.shareAsync(uri, {
    mimeType: 'application/json',
    dialogTitle: '모아 백업 저장',
    UTI: 'public.json',
  });
}

export type ImportResult =
  | {
      ok: true;
      state: PersistedState;
      /** 예전(v1.2.21) 백업에서 '체크할 때 건강 앱에 물 기록'을 켜 둔 루틴 — 설정 › 건강 앱 연동 › 물로 옮긴다 */
      legacyWaterRoutineIds: string[];
    }
  | { ok: false; reason: 'cancelled' | 'invalid' | 'newer' };

/** 파일을 골라 백업을 읽는다 (아직 적용하지 않는다) */
export async function pickBackup(): Promise<ImportResult> {
  const picked = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (picked.canceled || picked.assets.length === 0) return { ok: false, reason: 'cancelled' };
  try {
    const raw = await FileSystem.readAsStringAsync(picked.assets[0].uri);
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return { ok: false, reason: 'invalid' };
    const file = parsed as Partial<BackupFile>;
    // 더 새 앱에서 만든 백업은 형식이 다를 수 있어 섞어 읽지 않는다 (앱을 업데이트하면 읽힌다)
    if (
      file.kind === BACKUP_KIND &&
      typeof file.version === 'number' &&
      file.version > BACKUP_VERSION
    ) {
      return { ok: false, reason: 'newer' };
    }
    // 모아 백업 형식이 아니면 상태 자체를 바로 넣은 파일도 받아 준다.
    const candidate = file.kind === BACKUP_KIND ? file.state : parsed;
    const state = normalizeState(candidate);
    const legacyWaterRoutineIds = legacyHealthWriteIds(
      (candidate as { routines?: unknown } | undefined)?.routines,
    );
    return state ? { ok: true, state, legacyWaterRoutineIds } : { ok: false, reason: 'invalid' };
  } catch {
    return { ok: false, reason: 'invalid' };
  }
}

import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import type { PersistedState } from '../models/types';
import { normalizeState } from './routineStorage';

/**
 * 백업 — 루틴과 체크 기록 전체를 JSON 파일 하나로 내보내고 다시 불러온다.
 * 앱을 지우거나 폰을 바꿔도 이 파일만 있으면 그대로 되살릴 수 있다.
 */
const BACKUP_KIND = 'moa-backup';

interface BackupFile {
  kind: typeof BACKUP_KIND;
  version: 1;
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
    version: 1,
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
  { ok: true; state: PersistedState } | { ok: false; reason: 'cancelled' | 'invalid' };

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
    // 모아 백업 형식이 아니면 상태 자체를 바로 넣은 파일도 받아 준다.
    const candidate = file.kind === BACKUP_KIND ? file.state : parsed;
    const state = normalizeState(candidate);
    return state ? { ok: true, state } : { ok: false, reason: 'invalid' };
  } catch {
    return { ok: false, reason: 'invalid' };
  }
}

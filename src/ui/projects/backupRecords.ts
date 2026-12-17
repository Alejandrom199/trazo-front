import { useSyncExternalStore } from 'react';
import type { BackupRecord } from '@/core/model';

/** Respaldos por proyecto (id → registro). Fuera del proyecto: exportarlo no debe marcarlo como cambiado. */
const KEY = 'trazo.backups';
/** Aviso propio para que el recordatorio se entere de una exportación hecha desde el menú. */
const CHANGED = 'trazo:backups';

function readRaw(): string {
  try {
    return localStorage.getItem(KEY) ?? '{}';
  } catch {
    return '{}';
  }
}

function parse(raw: string): Record<string, BackupRecord> {
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, BackupRecord>) : {};
  } catch {
    return {};
  }
}

export function writeBackupRecord(projectId: string, record: BackupRecord): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...parse(readRaw()), [projectId]: record }));
  } catch {
    // Sin almacenamiento el aviso vuelve a salir la próxima vez: es lo prudente.
  }
  window.dispatchEvent(new Event(CHANGED));
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGED, onChange);
  return () => window.removeEventListener(CHANGED, onChange);
}

/** Registro de respaldo del proyecto; se actualiza al exportar o posponer. */
export function useBackupRecord(projectId: string | undefined): BackupRecord {
  const raw = useSyncExternalStore(subscribe, readRaw, () => '{}');
  return projectId ? parse(raw)[projectId] ?? {} : {};
}

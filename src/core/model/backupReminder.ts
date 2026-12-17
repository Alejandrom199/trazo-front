/**
 * Regla «Recordatorio de respaldo». Todo se guarda solo en este navegador:
 * borrar sus datos o cambiar de equipo lo pierde. Por eso se recuerda exportar
 * el proyecto (.trazo-project) cuando lleva tiempo sin respaldo y tiene cambios.
 *
 *   Dado un proyecto con cambios posteriores a su último respaldo,
 *   y han pasado REMIND_AFTER_DAYS desde ese respaldo (o desde que se creó, si nunca se exportó),
 *   y no se pospuso el aviso o ya pasó lo pospuesto,
 *   Entonces se muestra el aviso.
 *   «Más tarde» lo pospone SNOOZE_DAYS; exportar reinicia la cuenta.
 */
export const REMIND_AFTER_DAYS = 14;
export const SNOOZE_DAYS = 3;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Lo que se recuerda de cada proyecto, fuera del proyecto (exportarlo no debe cambiarlo). */
export interface BackupRecord {
  /** Última exportación, ISO. Sin valor: nunca se exportó. */
  exportedAt?: string;
  /** Hasta cuándo está pospuesto el aviso, ISO. */
  snoozedUntil?: string;
}

export interface BackupSubject {
  createdAt: string;
  /** El cambio más reciente: del proyecto o de cualquiera de sus diagramas. */
  lastChangeAt: string;
}

export function backupReminderDue(subject: BackupSubject, record: BackupRecord, now: Date): boolean {
  const at = now.getTime();
  if (record.snoozedUntil && Date.parse(record.snoozedUntil) > at) return false;
  if (record.exportedAt && Date.parse(subject.lastChangeAt) <= Date.parse(record.exportedAt)) return false;
  const since = Date.parse(record.exportedAt ?? subject.createdAt);
  return at - since >= REMIND_AFTER_DAYS * DAY_MS;
}

/** Días completos desde el último respaldo (o desde que se creó), para el texto del aviso. */
export function daysWithoutBackup(subject: BackupSubject, record: BackupRecord, now: Date): number {
  return Math.floor((now.getTime() - Date.parse(record.exportedAt ?? subject.createdAt)) / DAY_MS);
}

export function snoozedRecord(record: BackupRecord, now: Date): BackupRecord {
  return { ...record, snoozedUntil: new Date(now.getTime() + SNOOZE_DAYS * DAY_MS).toISOString() };
}

export function exportedRecord(now: Date): BackupRecord {
  return { exportedAt: now.toISOString() };
}

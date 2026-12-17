import { describe, expect, it } from 'vitest';
import { backupReminderDue, daysWithoutBackup, exportedRecord, snoozedRecord } from './backupReminder';

const now = new Date('2026-12-16T12:00:00Z');
const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();

describe('recordatorio de respaldo', () => {
  it('Dado un proyecto nunca exportado creado hace 14 días, Entonces avisa', () => {
    expect(backupReminderDue({ createdAt: daysAgo(14), lastChangeAt: daysAgo(1) }, {}, now)).toBe(true);
  });

  it('Dado un proyecto nunca exportado creado hace 13 días, Entonces todavía no avisa', () => {
    expect(backupReminderDue({ createdAt: daysAgo(13), lastChangeAt: daysAgo(1) }, {}, now)).toBe(false);
  });

  it('Dado un respaldo de hace 20 días y cambios después, Entonces avisa', () => {
    expect(backupReminderDue({ createdAt: daysAgo(60), lastChangeAt: daysAgo(2) }, { exportedAt: daysAgo(20) }, now)).toBe(true);
  });

  it('Dado un respaldo de hace 20 días sin cambios después, Entonces no avisa: el respaldo está al día', () => {
    expect(backupReminderDue({ createdAt: daysAgo(60), lastChangeAt: daysAgo(25) }, { exportedAt: daysAgo(20) }, now)).toBe(false);
  });

  it('Dado un aviso pospuesto que no venció, Entonces no avisa; al vencer, sí', () => {
    const subject = { createdAt: daysAgo(30), lastChangeAt: daysAgo(1) };
    const snoozed = snoozedRecord({}, now);
    expect(backupReminderDue(subject, snoozed, now)).toBe(false);
    expect(backupReminderDue(subject, snoozed, new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000))).toBe(true);
  });

  it('Exportar reinicia la cuenta y quita lo pospuesto', () => {
    const record = exportedRecord(now);
    expect(record.snoozedUntil).toBeUndefined();
    expect(daysWithoutBackup({ createdAt: daysAgo(90), lastChangeAt: now.toISOString() }, record, now)).toBe(0);
  });
});

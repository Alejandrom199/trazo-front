import { faShieldHalved, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { backupReminderDue, daysWithoutBackup, snoozedRecord } from '@/core/model';
import { usePersistenceStore } from '@/core/persistence/persistenceStore';
import { useProjectStore } from '@/core/store/projectStore';
import { useUiStore } from '@/ui/uiStore';
import { useBackupRecord, writeBackupRecord } from './backupRecords';
import { exportActiveProject } from './projectTransfer';

/**
 * Aviso para respaldar el proyecto abierto (regla en core/model/backupReminder):
 * exportarlo o posponerlo unos días. No tapa el lienzo: queda en una esquina.
 */
export function BackupReminder() {
  const project = useProjectStore((state) => state.project);
  const summaries = usePersistenceStore((state) => state.summaries);
  const record = useBackupRecord(project?.id);

  if (!project) return null;
  const ids = new Set(project.diagramIds);
  const lastChangeAt = summaries
    .filter((summary) => ids.has(summary.id))
    .reduce((latest, summary) => (summary.updatedAt > latest ? summary.updatedAt : latest), project.updatedAt);
  const subject = { createdAt: project.createdAt, lastChangeAt };
  const now = new Date();
  if (!backupReminderDue(subject, record, now)) return null;

  const days = daysWithoutBackup(subject, record, now);
  function exportNow() {
    const problem = exportActiveProject();
    if (problem) useUiStore.getState().showNotice(problem);
  }
  function later() {
    writeBackupRecord(project!.id, snoozedRecord(record, new Date()));
  }

  return (
    <aside role="status" aria-label="Respaldo del proyecto" className="pointer-events-auto absolute right-3 bottom-20 z-20 w-[min(20rem,calc(100%-1.5rem))] rounded-xl border border-warning/40 bg-surface p-4 shadow-panel">
      <div className="flex items-start gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-warning-soft text-warning"><FontAwesomeIcon icon={faShieldHalved} className="text-xs" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink-900">Respalda «{project.name}»</p>
          <p className="mt-1 text-xs leading-relaxed text-ink-600">
            {record.exportedAt ? `Hace ${days} días que no lo exportas` : 'Nunca lo exportaste'} y tiene cambios. Solo está guardado en este navegador: si se borran sus datos, se pierde.
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={exportNow} className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-brand">Exportar ahora</button>
            <button type="button" onClick={later} className="rounded-md px-3 py-1.5 text-xs font-medium text-ink-600 hover:bg-raised hover:text-ink-900">Más tarde</button>
          </div>
        </div>
        <button type="button" onClick={later} aria-label="Posponer el aviso" className="-mt-1 -mr-1 flex size-8 shrink-0 items-center justify-center rounded-md text-ink-400 hover:bg-raised hover:text-ink-900">
          <FontAwesomeIcon icon={faXmark} className="text-xs" />
        </button>
      </div>
    </aside>
  );
}

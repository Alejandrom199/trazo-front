import { faFolderMinus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { linksLostWithout, type DiagramProject } from '@/core/model';
import { useProjectStore } from '@/core/store/projectStore';

/** Botón «Quitar» de una fila de diagrama. Aparece al pasar el ratón o con el teclado; con el dedo, siempre. */
export function RemoveDiagramButton({ name, onClick, className = '' }: { name: string; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Quitar «${name}» del proyecto`}
      title="Quitar del proyecto (el diagrama sigue guardado)"
      className={`flex size-8 items-center justify-center rounded-md text-ink-400 opacity-0 hover:bg-danger-soft hover:text-danger focus-visible:opacity-100 group-hover/diagram:opacity-100 pointer-coarse:opacity-100 ${className}`}
    >
      <FontAwesomeIcon icon={faFolderMinus} className="text-[11px]" />
    </button>
  );
}

/**
 * Quitar un diagrama pide confirmación en su misma fila: el diagrama no se borra, pero
 * sus vínculos dentro del proyecto sí se pierden y no se pueden deshacer.
 */
export function RemoveDiagramConfirm({ project, diagramId, name, onDone }: { project: DiagramProject; diagramId: string; name: string; onDone: () => void }) {
  const lost = linksLostWithout(project, diagramId);
  return (
    <div
      role="alertdialog"
      aria-label={`Quitar «${name}»`}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.stopPropagation(); // cierra la pregunta, no el gestor de proyectos
        onDone();
      }}
      className="space-y-2 rounded-lg bg-danger-soft px-3 py-2 text-xs leading-relaxed text-ink-900"
    >
      <p>
        ¿Quitar «{name}» del proyecto? Sigue guardado en «Tus diagramas».
        {lost > 0 && ` Se ${lost === 1 ? 'pierde 1 vínculo suyo' : `pierden ${lost} vínculos suyos`} con otros diagramas, requisitos o pruebas.`}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          autoFocus
          onClick={() => {
            useProjectStore.getState().removeDiagram(diagramId, project.id);
            onDone();
          }}
          className="rounded-md bg-danger px-2.5 py-1 font-medium text-white hover:opacity-90"
        >
          Quitar
        </button>
        <button type="button" onClick={onDone} className="rounded-md px-2.5 py-1 text-ink-600 hover:bg-raised">Cancelar</button>
      </div>
    </div>
  );
}

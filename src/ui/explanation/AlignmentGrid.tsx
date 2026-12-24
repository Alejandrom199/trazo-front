import { alignAttachment } from '@/canvas/attachmentActions';
import type { DiagramNode } from '@/core/model';
import { alignmentOf, type AttachmentAlignment } from '@/core/registry';

const SPOTS: readonly (AttachmentAlignment & { label: string })[] = [
  { vertical: 'top', horizontal: 'left', label: 'Arriba a la izquierda' },
  { vertical: 'top', horizontal: 'center', label: 'Arriba' },
  { vertical: 'top', horizontal: 'right', label: 'Arriba a la derecha' },
  { vertical: 'middle', horizontal: 'left', label: 'A la izquierda' },
  { vertical: 'middle', horizontal: 'center', label: 'En el centro' },
  { vertical: 'middle', horizontal: 'right', label: 'A la derecha' },
  { vertical: 'bottom', horizontal: 'left', label: 'Abajo a la izquierda' },
  { vertical: 'bottom', horizontal: 'center', label: 'Abajo' },
  { vertical: 'bottom', horizontal: 'right', label: 'Abajo a la derecha' },
];

/** Los nueve sitios de una figura donde se puede alinear lo que lleva enlazado. */
export function AlignmentGrid({ host, node }: { host: DiagramNode; node: DiagramNode }) {
  const current = alignmentOf(host, node);
  const active = SPOTS.find((spot) => spot.horizontal === current.horizontal && spot.vertical === current.vertical);
  return (
    <div className="flex items-center gap-3">
      <div role="radiogroup" aria-label="Alineación dentro de la forma" className="grid shrink-0 grid-cols-3 rounded-lg border border-line p-0.5">
        {SPOTS.map((spot) => (
          <button
            key={spot.label}
            type="button"
            role="radio"
            aria-checked={spot === active}
            aria-label={spot.label}
            title={spot.label}
            disabled={node.locked}
            onClick={() => alignAttachment(host, node, spot)}
            className="group flex size-6 items-center justify-center rounded hover:bg-raised disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span className={`rounded-full ${spot === active ? 'size-2.5 bg-accent' : 'size-1.5 bg-ink-400/60 group-hover:bg-accent'}`} />
          </button>
        ))}
      </div>
      <p className="text-xs leading-relaxed text-ink-600">
        <span className="block font-medium text-ink-900">Alineación</span>
        {active?.label ?? 'Puesto a mano'}
      </p>
    </div>
  );
}

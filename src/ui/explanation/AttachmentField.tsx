import { faArrowPointer, faLinkSlash, faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { addAttachment } from '@/canvas/attachmentActions';
import type { Diagram, DiagramNode } from '@/core/model';
import { attachmentHost, attachmentsOf, canHostAttachments, detachNodes, displayName, isAttachable, type DiagramModule } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { AlignmentGrid } from './AlignmentGrid';
import { FieldGroup } from './formFields';
import { LabelField } from './LabelField';

/** Enlace del elemento: a qué figura está enlazado un texto o ecuación, o qué lleva enlazado una figura. */
export function AttachmentField({ node, diagram, module }: { node: DiagramNode; diagram: Diagram; module: DiagramModule }) {
  const host = attachmentHost(module, diagram, node);
  const attachments = attachmentsOf(module, diagram, node);

  if (host) {
    return (
      <FieldGroup label="Enlazado a" hint="Se mueve con esa forma. Puedes ponerlo encima o al lado: sigue enlazado.">
        <div className="flex items-center rounded-lg border border-line p-1">
          <button type="button" onClick={() => select(host.id)} title="Seleccionar la forma" className="h-8 min-w-0 flex-1 truncate rounded-md px-1.5 text-left text-sm text-ink-900 hover:text-accent">
            {displayName(module, host)}
          </button>
          <DetachButton name={displayName(module, host)} onClick={() => detach(module, [node.id])} />
        </div>
        <div className="mt-2">
          <AlignmentGrid host={host} node={node} />
        </div>
      </FieldGroup>
    );
  }
  const tools = canHostAttachments(module, node) ? (module.attachmentTools ?? []) : [];
  if (attachments.length > 0 || tools.length > 0) {
    return (
      <FieldGroup label={attachments.length > 0 ? 'Lleva enlazado' : 'Enlazar'} hint="Se mueve, se copia y se borra junto con esta forma.">
        <div className="space-y-2">
          {attachments.map((attachment) => (
            <AttachmentCard key={attachment.id} host={node} node={attachment} module={module} />
          ))}
          <div className="grid grid-cols-2 gap-2">
            {tools.map(({ artifactType, label }) => (
              <button
                key={artifactType}
                type="button"
                onClick={() => addAttachment(module, node, artifactType)}
                aria-label={`Agregar ${label.toLowerCase()} a la forma`}
                className="flex h-8 items-center justify-center gap-2 rounded-lg border border-line text-xs font-medium text-ink-900 hover:border-accent/50 hover:text-accent"
              >
                <FontAwesomeIcon icon={faPlus} className="text-[10px]" />
                {label}
              </button>
            ))}
          </div>
        </div>
      </FieldGroup>
    );
  }
  if (!isAttachable(module, node)) return null;
  return (
    <FieldGroup label="Enlace">
      <p className="text-xs leading-relaxed text-ink-600">
        Suéltalo encima de una forma para que se mueva con ella, o selecciona los dos con Shift y pulsa «Enlazar».
      </p>
    </FieldGroup>
  );
}

function detach(module: DiagramModule, nodeIds: string[]): void {
  useDiagramStore.getState().applyChange((diagram) => detachNodes(module, diagram, nodeIds));
}

const select = (nodeId: string) => useDiagramStore.getState().setSelection({ nodeIds: [nodeId], edgeIds: [] });

/** Un texto o ecuación enlazado: se edita aquí mismo, sin salir de la forma. */
function AttachmentCard({ host, node, module }: { host: DiagramNode; node: DiagramNode; module: DiagramModule }) {
  const kind = module.nodeKinds[node.artifactType];
  const typeName = module.artifacts.find((artifact) => artifact.type === node.artifactType)?.name ?? 'Texto';
  if (!kind) return null;
  return (
    <div className="rounded-lg border border-line p-2.5">
      <LabelField node={node} kind={kind} caption={typeName} />
      <div className="mt-2">
        <AlignmentGrid host={host} node={node} />
      </div>
      <div className="mt-1.5 flex justify-between">
        <button
          type="button"
          onClick={() => select(node.id)}
          title="Seleccionarlo solo, para moverlo o cambiar su tamaño"
          className="flex h-8 items-center gap-1.5 rounded-md px-2 text-xs text-ink-600 hover:bg-raised hover:text-accent"
        >
          <FontAwesomeIcon icon={faArrowPointer} />
          Mover aparte
        </button>
        <DetachButton name={displayName(module, node)} onClick={() => detach(module, [node.id])} />
      </div>
    </div>
  );
}

function DetachButton({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Desenlazar «${name}»`}
      className="flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs text-ink-600 hover:bg-raised hover:text-accent"
    >
      <FontAwesomeIcon icon={faLinkSlash} />
      Desenlazar
    </button>
  );
}

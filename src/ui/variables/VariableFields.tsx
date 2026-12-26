import { ASSIGNMENTS_KEY, parseAssignments, readAssignments, readGuard, type Diagram, type DiagramNode } from '@/core/model';
import { useDiagramStore } from '@/core/store/diagramStore';
import { Field, TextInput } from '@/ui/explanation/formFields';
import { openVariables } from './variablesAccess';

const problemClass = 'mt-1 text-[11px] leading-snug text-danger';

function VariablesLink({ count }: { count: number }) {
  return (
    <button type="button" onClick={openVariables} className="mt-1.5 text-xs font-medium text-accent hover:underline">
      {count === 0 ? 'Crear variables del diagrama' : `Ver las variables del diagrama (${count})`}
    </button>
  );
}

/** Lo que una acción asigna al ejecutarse, una asignación por línea, con sus errores debajo. */
export function AssignmentsField({ node, diagram }: { node: DiagramNode; diagram: Diagram }) {
  const text = readAssignments(node);
  const commit = (next: string) => {
    const { [ASSIGNMENTS_KEY]: _previous, ...props } = node.props;
    useDiagramStore.getState().updateNode(node.id, { props: next === '' ? props : { ...props, [ASSIGNMENTS_KEY]: next } });
  };
  return (
    <div>
      <Field label="Asignaciones" hint="Qué variables cambia al ejecutarse. Una por línea; se guardan al salir del campo.">
        <TextInput value={text} multiline enterBreaks placeholder="p. ej. intentos = intentos + 1" onCommit={commit} />
      </Field>
      {parseAssignments(text, diagram.variables).map(({ line, result }, index) => !result.ok && <p key={index} className={problemClass}>«{line}»: {result.error}</p>)}
      <VariablesLink count={diagram.variables.length} />
    </div>
  );
}

/** Debajo de una guarda: si se calcula con las variables o qué le falta para calcularse. */
export function GuardReadingNote({ guard, diagram }: { guard: string; diagram: Diagram }) {
  const reading = readGuard(guard, diagram.variables);
  return (
    <div>
      {reading.kind === 'invalid' && <p className={problemClass}>{reading.error}</p>}
      {reading.kind === 'condition' && <p className="mt-1 text-[11px] leading-snug text-success">El recorrido la calcula con las variables.</p>}
      <VariablesLink count={diagram.variables.length} />
    </div>
  );
}

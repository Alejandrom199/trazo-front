import { faPlus, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState } from 'react';
import { addVariable, removeVariable, renameVariable, updateVariable, variableNameProblem, type Diagram, type DiagramVariable, type VariableType, type VariableValue } from '@/core/model';
import { useDiagramStore } from '@/core/store/diagramStore';
import { inputClass, TextInput } from '@/ui/explanation/formFields';

const TYPE_OPTIONS: { value: VariableType; label: string }[] = [
  { value: 'number', label: 'Número' },
  { value: 'text', label: 'Texto' },
  { value: 'boolean', label: 'Sí / no' },
];

/** Las variables del diagrama: nombre, tipo y valor con el que empieza cada recorrido. */
export function VariablesEditor({ diagram }: { diagram: Diagram }) {
  const { variables } = diagram;
  const apply = useDiagramStore((state) => state.applyChange);
  return (
    <section aria-label="Variables del diagrama" className="h-full overflow-y-auto p-4">
      <h3 className="text-sm font-semibold text-ink-900">Variables del diagrama</h3>
      <p className="mt-1 text-xs leading-relaxed text-ink-600">
        Datos que cambian durante el recorrido. Una acción los asigna (<code>intentos = intentos + 1</code>) y una decisión los consulta en sus guardas (<code>intentos &lt; 3</code>).
      </p>
      {variables.length > 0 && (
        <ul className="mt-3 space-y-2">
          {variables.map((variable) => <VariableRow key={variable.name} variable={variable} others={variables.filter((other) => other !== variable)} />)}
        </ul>
      )}
      <button
        type="button"
        onClick={() => apply(addVariable)}
        className="mt-3 flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-line text-xs font-medium text-ink-900 hover:border-accent/50 hover:text-accent"
      >
        <FontAwesomeIcon icon={faPlus} /> Agregar variable
      </button>
      <p className="mt-4 text-xs leading-relaxed text-ink-400">Selecciona una figura o una conexión para editar sus propiedades.</p>
    </section>
  );
}

function VariableRow({ variable, others }: { variable: DiagramVariable; others: DiagramVariable[] }) {
  const [problem, setProblem] = useState<string | null>(null);
  const apply = useDiagramStore((state) => state.applyChange);
  const { name, type, initial } = variable;

  function rename(next: string) {
    const found = variableNameProblem(next, others);
    setProblem(found);
    if (!found) apply((diagram) => renameVariable(diagram, name, next));
  }
  const setInitial = (value: VariableValue | null) => {
    setProblem(null);
    apply((diagram) => updateVariable(diagram, name, { initial: value }));
  };
  function setTyped(text: string) {
    if (text === '') return setInitial(null);
    if (type === 'text') return setInitial(text);
    const number = Number(text.replace(',', '.'));
    if (Number.isFinite(number)) return setInitial(number);
    setProblem(`«${text}» no es un número.`);
  }

  return (
    <li className="rounded-lg border border-line p-2">
      <div className="flex gap-1.5">
        <div className="min-w-0 flex-1"><TextInput value={name} label={`Nombre de ${name}`} onCommit={rename} /></div>
        <button
          type="button"
          onClick={() => apply((diagram) => removeVariable(diagram, name))}
          aria-label={`Quitar ${name}`}
          title={`Quitar ${name}`}
          className="flex size-9 shrink-0 items-center justify-center rounded-lg text-xs text-ink-400 hover:bg-danger-soft hover:text-danger"
        >
          <FontAwesomeIcon icon={faTrashCan} />
        </button>
      </div>
      <div className="mt-1.5 grid grid-cols-2 gap-1.5">
        <select aria-label={`Tipo de ${name}`} value={type} onChange={(event) => { setProblem(null); apply((diagram) => updateVariable(diagram, name, { type: event.target.value as VariableType })); }} className={inputClass}>
          {TYPE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        {type === 'boolean' ? (
          <select aria-label={`Valor inicial de ${name}`} value={String(initial)} onChange={(event) => setInitial(event.target.value === 'null' ? null : event.target.value === 'true')} className={inputClass}>
            <option value="true">Sí</option>
            <option value="false">No</option>
            <option value="null">Sin valor</option>
          </select>
        ) : (
          <TextInput value={initial === null ? '' : String(initial)} label={`Valor inicial de ${name}`} placeholder="Sin valor" onCommit={setTyped} />
        )}
      </div>
      {problem && <p role="alert" className="mt-1.5 text-[11px] leading-snug text-danger">{problem}</p>}
    </li>
  );
}

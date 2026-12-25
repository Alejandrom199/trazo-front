import { updateNode, type DiagramNode } from '@/core/model';
import { readNumberProperty, readSelectProperty, readTextProperty, type DiagramModule, type PropertyDefinition } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { commonValue } from '@/ui/selection/selectionSummary';
import { ColorSwatches } from './ColorSwatches';
import { Field, inputClass, NumberInput, SliderField, TextInput } from './formFields';

const MIXED = 'Varios';

/**
 * Propiedades visuales que declara el tipo, para un nodo o varios a la vez: cada cambio
 * se aplica a todos en un solo paso de deshacer. Los campos que difieren dicen «Varios».
 * Una ecuación ajusta su caja a lo que pase a ocupar.
 */
export function PropertyFields({ nodes, properties, module }: { nodes: readonly DiagramNode[]; properties: readonly PropertyDefinition[]; module: DiagramModule }) {
  const hasEquations = nodes.some((node) => module.nodeKinds[node.artifactType]?.labelEditor === 'equation');
  const refit = () => {
    // Se carga aparte porque mide con KaTeX; si no se puede (sin conexión), la caja se queda como estaba.
    if (hasEquations) import('@/ui/equations/equationBox').then(({ refitEquations }) => refitEquations(module, nodes.map(({ id }) => id))).catch(() => undefined);
  };
  const write = (key: string, value: unknown) => {
    useDiagramStore.getState().updateNodes(nodes.map((node) => ({ id: node.id, patch: { props: { ...node.props, [key]: value } } })));
    refit();
  };
  /** Mientras se arrastra una barra: el paso de deshacer lo abrió `checkpoint` al empezar. */
  const slide = (key: string, value: number) => {
    useDiagramStore.getState().adjustLayout((diagram) => nodes.reduce((current, node) => updateNode(current, node.id, { props: { ...node.props, [key]: value } }), diagram));
    refit();
  };
  return (
    <>
      {properties.map((property) => (
        <PropertyField key={property.key} nodes={nodes} property={property} onCommit={(value) => write(property.key, value)} onSlide={(value) => slide(property.key, value)} />
      ))}
    </>
  );
}

interface PropertyFieldProps {
  nodes: readonly DiagramNode[];
  property: PropertyDefinition;
  onCommit: (value: string | number) => void;
  onSlide: (value: number) => void;
}

function PropertyField({ nodes, property, onCommit, onSlide }: PropertyFieldProps) {
  if (property.kind === 'text') {
    const shared = commonValue(nodes.map((node) => readTextProperty(node, property)));
    return (
      <Field label={property.label} hint={property.hint}>
        <TextInput value={shared ?? ''} placeholder={shared === null ? MIXED : property.placeholder} onCommit={onCommit} />
      </Field>
    );
  }
  if (property.kind === 'number' && property.slider) {
    const shared = commonValue(nodes.map((node) => readNumberProperty(node, property)));
    return <SliderField property={property} value={shared} onStart={useDiagramStore.getState().checkpoint} onChange={onSlide} />;
  }
  if (property.kind === 'number') {
    return (
      <Field label={property.label} hint={`Entre ${property.min} y ${property.max}${property.unit ?? ''}`}>
        <NumberInput
          prefix={property.unit ?? ''}
          value={commonValue(nodes.map((node) => readNumberProperty(node, property)))}
          placeholder={MIXED}
          min={property.min}
          max={property.max}
          onCommit={onCommit}
        />
      </Field>
    );
  }
  const shared = commonValue(nodes.map((node) => readSelectProperty(node, property)));
  if (property.options.some((option) => option.swatch)) {
    return <ColorSwatches label={property.label} hint={property.hint} value={shared} options={property.options} allowsCustom={property.allowsCustomColor} onChange={onCommit} />;
  }
  return (
    <Field label={property.label} hint={property.hint}>
      <select value={shared ?? ''} onChange={(event) => onCommit(event.target.value)} className={inputClass}>
        {shared === null && <option value="">{MIXED}</option>}
        {property.options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

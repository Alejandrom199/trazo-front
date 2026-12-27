import type { Diagram } from '@/core/model';
import { readTextProperty, type NodeDetail, type TextPropertyDefinition } from '@/core/registry';
import { NeuralArtifact as N } from './artifactTypes';
import { readLesson, type Lesson, type LessonStep } from './lesson';
import { isInput } from './neurons';
import { deltaSymbol, sumSymbol, table, tex, valueSymbol } from './notation';

/**
 * La tarjeta «Paso a paso»: cuenta un paso de la lección con su ecuación y sus números. El paso
 * elegido manda en todo el dibujo: lo que se calcula después todavía no se ve. Por eso, para
 * animar la red basta con que cada cuadro tenga un paso distinto.
 */
export const lessonStep: TextPropertyDefinition = {
  kind: 'text', key: 'step', label: 'Paso a la vista', defaultValue: '',
  hint: 'La red muestra solo lo calculado hasta ese paso.',
  choices: (diagram) => {
    const lesson = readLesson(diagram);
    return [{ value: '', label: 'Toda la cuenta' }, ...(typeof lesson === 'string' ? [] : lesson.steps.map((step) => ({ value: step.code, label: stepName(step) })))];
  },
};

export const stepName = ({ code, title }: LessonStep): string => `${code} ${title}`;

/** El paso elegido en la tarjeta; null si no hay tarjeta, no se eligió o la red ya no tiene ese paso. */
export function chosenStep(diagram: Diagram, { steps }: Lesson): LessonStep | null {
  const card = diagram.nodes.find((node) => node.artifactType === N.lesson);
  const code = card ? readTextProperty(card, lessonStep) : '';
  return steps.find((step) => step.code === code) ?? null;
}

export function lessonCardDetail(lesson: Lesson | string, step: LessonStep | null): NodeDetail {
  if (typeof lesson === 'string') return { short: '', facts: [], problem: lesson };
  if (!step) {
    return {
      short: 'Toda la cuenta',
      facts: [
        { name: 'Qué se ve', value: `Todos los valores que calcula la red${lesson.training ? ', también el error y la culpa de cada neurona' : ''}. Elige un paso en Propiedades para ver su ecuación.` },
        { name: 'Valores', value: allValues(lesson), latex: true },
      ],
    };
  }
  const index = lesson.steps.indexOf(step);
  const [previous, next] = [lesson.steps[index - 1], lesson.steps[index + 1]];
  const equation = (name: string, latex: string | undefined) => (latex ? [{ name, value: latex, latex: true }] : []);
  return {
    short: stepName(step),
    facts: [
      { name: 'Qué se calcula', value: step.what },
      ...equation('Ecuación', step.formula),
      ...equation('De dónde sale', step.origin),
      ...equation('Con números', step.numbers),
      { name: 'Trazabilidad', value: [previous && `Viene de ${previous.code}.`, next && `Sigue ${next.code}.`, step.uses].filter(Boolean).join(' ') },
    ],
  };
}

function allValues({ net, results, training }: Lesson): string {
  const columns = net.order.flatMap((neuron) => {
    const { z, a } = results.get(neuron.node.id)!;
    const delta = training?.gradients.deltas.get(neuron.node.id);
    return [
      ...(isInput(neuron) ? [] : [[sumSymbol(neuron), tex(z!)]]),
      [valueSymbol(net, neuron), tex(a!)],
      ...(delta === undefined ? [] : [[deltaSymbol(neuron), tex(delta)]]),
    ];
  });
  return table(['Valor', 'Resultado'], [...columns, ...(training ? [['L', tex(training.loss)]] : [])]);
}

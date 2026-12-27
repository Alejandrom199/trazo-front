type Raw = Record<string, unknown>;

const isRecord = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * v8 → v9: una neurona valía 1 si su suma llegaba a un umbral. Ahora suma además un sesgo y
 * decide con el escalón o la sigmoide: es la misma cuenta con el umbral cambiado de signo.
 * También en el contenido de cada cuadro.
 */
export function thresholdsToBiases(raw: Raw): Raw {
  const frames = Array.isArray(raw.frames) ? raw.frames.map((frame: unknown) => (isRecord(frame) && isRecord(frame.content) ? { ...frame, content: withBiases(frame.content) } : frame)) : raw.frames;
  return { ...withBiases(raw), frames };
}

const withBiases = (content: Raw): Raw => ({ ...content, nodes: Array.isArray(content.nodes) ? content.nodes.map(withBias) : content.nodes });

function withBias(node: unknown): unknown {
  if (!isRecord(node) || node.artifactType !== 'neuron' || !isRecord(node.props) || typeof node.props.threshold !== 'string') return node;
  const { threshold, status: _status, ...props } = node.props;
  return { ...node, props: { ...props, bias: opposite(threshold as string), activation: 'step' } };
}

function opposite(number: string): string {
  const text = number.trim();
  if (/^[−-]/.test(text)) return text.slice(1);
  return /^0*([.,]0*)?$/.test(text) ? text : `−${text}`;
}

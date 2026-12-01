import { describe, expect, it } from 'vitest';
import { trazoFileKind } from './importTrazoFile';

describe('trazoFileKind', () => {
  it('reconoce un proyecto por su formato', () => {
    expect(trazoFileKind(JSON.stringify({ format: 'trazo-project', project: {} }))).toBe('project');
  });
  it('lo demás se trata como diagrama (y su lector dirá si no lo es)', () => {
    expect(trazoFileKind(JSON.stringify({ id: 'd1', diagramType: 'activity' }))).toBe('diagram');
    expect(trazoFileKind('esto no es json')).toBe('diagram');
  });
});

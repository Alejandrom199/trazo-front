import { describe, expect, it } from 'vitest';
import { requirementDefaults, reviewRequirement, vagueWordsIn, type Requirement } from '@/core/model';
import { duplicateRequirementCode, requirementNotVerifiable } from './rules';

const requirement = (patch: Partial<Requirement>): Requirement => ({ ...requirementDefaults(), id: patch.code ?? 'r', code: 'RF-01', title: 'Registrar socio', kind: 'funcional', createdAt: '', ...patch });
const snapshot = (requirements: Requirement[]) => ({ diagrams: [], traceLinks: [], requirements, requirementLinks: [] });

describe('calidad de requisitos según ISO/IEC/IEEE 29148', () => {
  it('Dadas escapatorias y frases abiertas, Entonces las señala como ambiguas', () => {
    expect(vagueWordsIn('El sistema deberá avisar si es posible por correo y/o SMS.')).toEqual(['si es posible', 'y/o']);
  });

  it('Dado un requisito aprobado sin método de verificación, Entonces sugiere elegirlo', () => {
    const approved = requirement({ status: 'aprobado', description: 'El sistema permitirá al bibliotecario registrar un socio.', category: 'Gestión', details: ['Pide nombre y cédula.'] });
    expect(reviewRequirement(approved).some((hint) => hint.text.includes('cómo se verificará'))).toBe(true);
    expect(reviewRequirement({ ...approved, verificationMethod: 'prueba' }).some((hint) => hint.text.includes('cómo se verificará'))).toBe(false);
  });

  it('Dado un requisito sin obligación, Entonces aparece en Problemas; como advertencia si ya está aprobado', () => {
    const vague = requirement({ description: 'Registro rápido de socios.' });
    expect(requirementNotVerifiable.check(snapshot([vague])).map((issue) => issue.severity)).toEqual(['info']);
    expect(requirementNotVerifiable.check(snapshot([{ ...vague, status: 'aprobado' }])).map((issue) => issue.severity)).toEqual(['warning']);
    expect(requirementNotVerifiable.check(snapshot([{ ...vague, status: 'descartado' }]))).toEqual([]);
  });

  it('Dados dos requisitos con el mismo código, Entonces es un error', () => {
    const issues = duplicateRequirementCode.check(snapshot([requirement({ id: 'a' }), requirement({ id: 'b', code: 'rf-01', title: 'Otro' }), requirement({ id: 'c', code: 'RF-02' })]));
    expect(issues).toHaveLength(1);
    expect(issues[0]!.message).toContain('RF-01');
  });
});

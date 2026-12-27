import type { HowTo } from '@/core/registry';

/** Cómo se amplía UML con palabras propias. */
export const profileHowTo: HowTo = {
  places: {
    profile: { where: 'Por fuera de todo', before: [], after: ['metaclass', 'stereotype'], why: 'Es la caja de tu vocabulario: lo demás se define dentro.', home: null },
    metaclass: { where: 'Dentro del perfil', before: ['profile'], after: ['stereotype'], why: 'Es la pieza de UML que ya existe. Sin ella, el estereotipo no tiene qué ampliar.' },
    stereotype: { where: 'Dentro del perfil', before: ['profile', 'metaclass'], after: [], why: 'Tu palabra nueva. Va después de la metaclase porque apunta hacia ella.' },
  },
  paths: [
    {
      id: 'vocabulary',
      name: 'Un vocabulario propio',
      steps: [
        { title: 'El perfil', why: 'Ponle el nombre del tema: Web, Seguridad. Todo lo que definas queda dentro.', artifactTypes: ['profile'] },
        { title: 'Lo que ya existe', why: 'La pieza de UML que quieres ampliar: Class, Component. Decide a qué se le podrá poner tu palabra.', artifactTypes: ['metaclass'] },
        { title: 'Tus palabras', why: 'Un estereotipo por cada concepto que se repite en tus diagramas: «endpoint», «servicio».', artifactTypes: ['stereotype'] },
        { title: 'Qué amplía cada una', why: 'La flecha sale de tu palabra y llega a lo que ya existía, nunca al revés.', artifactTypes: ['extension'] },
        { title: 'Las que dependen entre sí', why: 'Solo si una de tus palabras necesita a otra.', artifactTypes: ['profileReference'], optional: true },
      ],
    },
  ],
};

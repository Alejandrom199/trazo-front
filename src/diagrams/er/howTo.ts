import type { ArtifactPlace, HowTo } from '@/core/registry';
import { ErArtifact as E } from './artifactTypes';

/** Cómo se dibuja qué datos se guardan y cómo se relacionan, antes de pensar en tablas. */

const ATTRIBUTES = [E.keyAttribute, E.attribute, E.multivaluedAttribute, E.derivedAttribute];

const places: Record<string, ArtifactPlace> = {
  [E.entity]: { before: [E.relationship], after: [E.relationship, E.identifyingRelationship, ...ATTRIBUTES], why: 'Algo de lo que se guardan datos: Cliente, Libro. Dos entidades nunca se tocan: entre ellas va una relación.' },
  [E.weakEntity]: { before: [E.identifyingRelationship], after: ATTRIBUTES, why: 'No se reconoce sola: necesita a otra, como la habitación a su hotel. Por eso va detrás de su relación.' },
  [E.relationship]: { before: [E.entity], after: [E.entity, E.attribute], why: 'El verbo entre dos entidades: Cliente «compra» Producto. Va en medio de las dos.' },
  [E.identifyingRelationship]: { before: [E.entity], after: [E.weakEntity], why: 'Une a la entidad débil con la que le da identidad: va entre las dos.' },
  [E.keyAttribute]: { where: 'Junto a su entidad', before: [E.weakEntity, E.entity], after: [], why: 'El dato que no se repite, como la cédula. Es el primero que se busca en cada entidad.' },
  [E.attribute]: { where: 'Junto a su entidad o su relación', before: [E.relationship, E.weakEntity, E.entity], after: [], why: 'Un dato de aquello a lo que va unido. Si es de las dos partes, como la fecha de compra, va en la relación.' },
  [E.multivaluedAttribute]: { where: 'Junto a su entidad', before: [E.weakEntity, E.entity], after: [], why: 'Un dato del que puede haber varios, como los teléfonos.' },
  [E.derivedAttribute]: { where: 'Junto a su entidad', before: [E.weakEntity, E.entity], after: [], why: 'Se calcula con otro, como la edad con la fecha de nacimiento: no se guarda.' },
};

export const erHowTo: HowTo = {
  places,
  paths: [
    {
      id: 'data',
      name: 'Los datos que se guardan',
      steps: [
        { title: 'De qué se guardan datos', why: 'Busca los sustantivos de los que hay que recordar algo: Cliente, Producto. Si solo guardas un dato suyo, es un atributo y no una entidad.', artifactTypes: [E.entity] },
        { title: 'Cómo se relacionan', why: 'Lee la frase completa: «un cliente compra productos». El verbo es el rombo y va entre las dos.', artifactTypes: [E.relationship, E.identifyingRelationship] },
        { title: 'Lo que depende de otro', why: 'Las que no se reconocen solas: el detalle de una factura no significa nada sin ella.', artifactTypes: [E.weakEntity], optional: true },
        { title: 'Qué se sabe de cada uno', why: 'Primero la clave, que no se repite; después los demás datos. Déjalos para cuando las relaciones estén claras.', artifactTypes: ATTRIBUTES },
        { title: 'Las uniones y cuántos hay', why: 'Une cada entidad con su relación y escribe cuántas participan: (0,N) o (1,1). De ahí salen las claves foráneas.', artifactTypes: [E.participation, E.attributeLink] },
      ],
    },
  ],
};

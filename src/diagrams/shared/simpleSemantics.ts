/**
 * Semántica de los diagramas «simples». Cada uno vive ahora en su propia carpeta
 * (`<diagrama>/semantics.ts`) y comparte herramientas en `semanticsKit.ts`;
 * este archivo solo los reúne para quien los importe desde aquí.
 */
export { objectSemantics } from '@/diagrams/object/semantics';
export { profileSemantics } from '@/diagrams/profile/semantics';
export { compositeSemantics } from '@/diagrams/composite/semantics';
export { communicationSemantics } from '@/diagrams/communication/semantics';
export { interactionOverviewSemantics } from '@/diagrams/interactionOverview/semantics';
export { timingSemantics } from '@/diagrams/timing/semantics';

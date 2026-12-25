import type { ShortcutTool } from '@/core/registry';
import { FreeArtifact as F } from './artifactTypes';

/** Botones destacados de la paleta. */
export const FREE_QUICK_TOOLS: readonly ShortcutTool[] = [{ artifactType: F.equation, label: 'Nueva ecuación' }];

/** Lo que las propiedades de una figura ofrecen agregarle, ya enlazado. */
export const FREE_ATTACHMENT_TOOLS: readonly ShortcutTool[] = [
  { artifactType: F.equation, label: 'Ecuación' },
  { artifactType: F.text, label: 'Texto' },
];

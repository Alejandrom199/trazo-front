import { atFrame, type Diagram } from '@/core/model';
import { parseDiagram } from './diagramFormat';
import type { KeyValueStorage } from './diagramRepository';

/**
 * Versiones de un diagrama: fotos completas que se pueden comparar, restaurar o
 * abrir como copia. Las guarda el usuario con nombre («Entrega 1») o se toman
 * solas mientras trabaja (como mucho una cada AUTO_INTERVAL_MS, y solo si hubo cambios).
 * Cada diagrama guarda las suyas en su propia clave.
 */

export interface DiagramVersion {
  id: string;
  createdAt: string;
  /** Nombre que le puso el usuario; vacío en las automáticas. */
  name: string;
  auto: boolean;
  diagram: Diagram;
}

export const versionsKey = (diagramId: string) => `trazo.versions.${diagramId}`;

/** Cada cuánto se toma una versión automática mientras se trabaja. */
export const AUTO_INTERVAL_MS = 10 * 60 * 1000;
/** Automáticas que se conservan por diagrama; las con nombre no se descartan solas. */
export const MAX_AUTO_VERSIONS = 20;

/** Lo que define el contenido (sin fechas): dos fotos iguales no hacen falta dos veces. */
export function contentSignature(diagram: Diagram): string {
  // Desde el primer cuadro: ver otro no es un cambio de contenido.
  const { nodes, edges, groups, variables, frames, name, description } = atFrame(diagram, diagram.frames[0]?.id ?? '');
  return JSON.stringify({ nodes, edges, groups, variables, frames, name, description });
}

export function createVersionRepository(storage: KeyValueStorage, now: () => Date = () => new Date(), newId: () => string = () => crypto.randomUUID()) {
  function read(diagramId: string): DiagramVersion[] {
    try {
      const parsed: unknown = JSON.parse(storage.getItem(versionsKey(diagramId)) ?? '[]');
      if (!Array.isArray(parsed)) return [];
      return parsed.flatMap((entry): DiagramVersion[] => {
        if (!entry || typeof entry !== 'object') return [];
        const { id, createdAt, name, auto, diagram } = entry as Record<string, unknown>;
        const result = parseDiagram(diagram);
        if (typeof id !== 'string' || typeof createdAt !== 'string' || !result.ok) return [];
        return [{ id, createdAt, name: typeof name === 'string' ? name : '', auto: auto === true, diagram: result.diagram }];
      });
    } catch {
      return [];
    }
  }

  function write(diagramId: string, versions: DiagramVersion[]): void {
    if (versions.length === 0) storage.removeItem(versionsKey(diagramId));
    else storage.setItem(versionsKey(diagramId), JSON.stringify(versions));
  }

  return {
    /** Versiones del diagrama, la más reciente primero. */
    list(diagramId: string): DiagramVersion[] {
      return read(diagramId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },

    /** Guarda una foto del diagrama tal como está. Devuelve la versión creada. */
    save(diagram: Diagram, name: string, auto = false): DiagramVersion {
      const version: DiagramVersion = { id: newId(), createdAt: now().toISOString(), name: name.trim(), auto, diagram };
      let versions = [version, ...read(diagram.id)];
      const autos = versions.filter((entry) => entry.auto).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      if (autos.length > MAX_AUTO_VERSIONS) {
        const dropped = new Set(autos.slice(MAX_AUTO_VERSIONS).map((entry) => entry.id));
        versions = versions.filter((entry) => !dropped.has(entry.id));
      }
      write(diagram.id, versions);
      return version;
    },

    /**
     * Versión automática: solo si pasó el intervalo desde la última versión y el
     * contenido cambió. Devuelve la creada o null.
     */
    autoSave(diagram: Diagram): DiagramVersion | null {
      const latest = this.list(diagram.id)[0];
      if (latest) {
        if (now().getTime() - new Date(latest.createdAt).getTime() < AUTO_INTERVAL_MS) return null;
        if (contentSignature(latest.diagram) === contentSignature(diagram)) return null;
      }
      return this.save(diagram, '', true);
    },

    rename(diagramId: string, versionId: string, name: string): void {
      write(diagramId, read(diagramId).map((entry) => (entry.id === versionId ? { ...entry, name: name.trim(), auto: false } : entry)));
    },

    remove(diagramId: string, versionId: string): void {
      write(diagramId, read(diagramId).filter((entry) => entry.id !== versionId));
    },

    removeAll(diagramId: string): void {
      storage.removeItem(versionsKey(diagramId));
    },
  };
}

export type VersionRepository = ReturnType<typeof createVersionRepository>;

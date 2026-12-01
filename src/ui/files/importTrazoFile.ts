import { PROJECT_FILE_FORMAT } from '@/core/model';
import { useDiagramStore } from '@/core/store/diagramStore';
import { importProjectText } from '@/ui/projects/projectTransfer';
import { useUiStore } from '@/ui/uiStore';
import { diagramFromJson } from './fileTransfer';

/** Qué trae un archivo de Trazo: un proyecto completo o un diagrama suelto. */
export function trazoFileKind(text: string): 'project' | 'diagram' {
  try {
    const raw: unknown = JSON.parse(text);
    return typeof raw === 'object' && raw !== null && (raw as { format?: unknown }).format === PROJECT_FILE_FORMAT ? 'project' : 'diagram';
  } catch {
    return 'diagram';
  }
}

/**
 * Importa cualquier archivo de Trazo, sea un diagrama (.json) o un proyecto
 * (.trazo-project): reconoce cuál es por su contenido, así da igual desde qué
 * menú se elija. Devuelve el aviso para el usuario.
 */
export function importTrazoFile(text: string, fileName: string): string {
  if (trazoFileKind(text) === 'project') {
    const message = importProjectText(text, fileName);
    useUiStore.getState().setProjectSidebarOpen(true);
    return message;
  }
  const result = diagramFromJson(text);
  if (!result.ok) return `No se pudo importar «${fileName}»: ${result.error}`;
  useDiagramStore.getState().openDiagram(result.diagram);
  return `Se importó «${result.diagram.name}» como un diagrama nuevo.`;
}

/** Tipos de archivo que aceptan los selectores de importar. */
export const TRAZO_FILE_ACCEPT = 'application/json,.json,.trazo-project';

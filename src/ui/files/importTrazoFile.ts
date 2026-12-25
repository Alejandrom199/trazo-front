import { PROJECT_FILE_FORMAT } from '@/core/model';
import { useDiagramStore } from '@/core/store/diagramStore';
import { saveCurrentNow } from '@/ui/projects/projectActions';
import { importProjectText } from '@/ui/projects/projectTransfer';
import { useUiStore } from '@/ui/uiStore';
import { diagramFromJson } from './fileTransfer';

/** Cómo terminó una importación, con el aviso para el usuario. */
export interface ImportResult {
  ok: boolean;
  message: string;
}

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
 * menú se elija.
 */
export function importTrazoFile(text: string, fileName: string): ImportResult {
  // Lo importado se abre en lugar de lo que hay: sus últimos cambios se guardan antes.
  saveCurrentNow();
  if (trazoFileKind(text) === 'project') {
    const result = importProjectText(text, fileName);
    if (result.ok) useUiStore.getState().setProjectSidebarOpen(true);
    return result;
  }
  const result = diagramFromJson(text);
  if (!result.ok) return { ok: false, message: `No se pudo importar «${fileName}»: ${result.error}` };
  useDiagramStore.getState().openDiagram(result.diagram);
  return { ok: true, message: `Se importó «${result.diagram.name}» como un diagrama nuevo.` };
}

/** Tipos de archivo que aceptan los selectores de importar. */
export const TRAZO_FILE_ACCEPT = 'application/json,.json,.trazo-project';

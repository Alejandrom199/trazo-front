import { faChevronDown, faClockRotateLeft, faFileArrowDown, faFileCode, faFileImport, faFileImage, faFile, faFolderOpen, faPenRuler } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useRef, useState, type ChangeEvent } from 'react';
import { useDiagramImageExport, type ImageExportOptions } from '@/canvas/exportImage';
import { isScratch, openScratchCanvas } from '@/core/persistence/scratchCanvas';
import { useDiagramStore } from '@/core/store/diagramStore';
import { diagramToText, hasNativeText, TEXT_FORMATS, type TextFormat } from '@/diagrams/shared/textExport';
import { ExportDialog } from '@/ui/files/ExportDialog';
import { diagramToJson, downloadText, downloadUrl, toFileName } from '@/ui/files/fileTransfer';
import { importTrazoFile, TRAZO_FILE_ACCEPT } from '@/ui/files/importTrazoFile';
import { useUiStore } from '@/ui/uiStore';
import { DropdownMenu, MenuItem, MenuSection } from './menu';
import { openScreen } from '@/ui/navigation/route';

const current = () => useDiagramStore.getState().diagram;

/**
 * Menú «Archivo»: lo del diagrama abierto. Crear o abrir otro, exportarlo
 * (imagen o .json) y el único «Importar…» de la app, que reconoce solo si el
 * archivo es un diagrama o un proyecto. Lo demás del proyecto vive en su menú.
 */
export function FileMenu() {
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const exportImage = useDiagramImageExport();
  const showNotice = useUiStore((state) => state.showNotice);

  function exportJson() {
    const diagram = current();
    if (!diagram) return;
    downloadText(diagramToJson(diagram), `${toFileName(diagram.name)}.json`, 'application/json');
    useUiStore.getState().noteExport();
  }

  function exportText(format: TextFormat) {
    const diagram = current();
    if (!diagram) return;
    const { extension, label } = TEXT_FORMATS.find((option) => option.value === format)!;
    downloadText(diagramToText(diagram, format), `${toFileName(diagram.name)}.${extension}`, 'text/plain');
    if (!hasNativeText(diagram, format)) showNotice(`${label} no tiene notación propia para este tipo de diagrama: se exportó como cajas y flechas.`);
    useUiStore.getState().noteExport();
  }

  /** Pista del menú: si el diagrama abierto tiene notación propia en ese formato o sale como grafo genérico. */
  function textHint(format: TextFormat): string {
    const diagram = current();
    const target = format === 'plantuml' ? 'PlantUML' : 'Mermaid';
    return diagram && !hasNativeText(diagram, format) ? `Como cajas y flechas, para pegar en ${target}` : `Texto para pegar en ${target}, un README o un informe`;
  }

  async function exportAs(options: ImageExportOptions) {
    const diagram = current();
    if (!diagram) return;
    setExporting(false);
    setBusy(true);
    try {
      const url = await exportImage(options);
      downloadUrl(url, `${toFileName(diagram.name)}.${options.format}`);
      useUiStore.getState().noteExport();
    } catch (error) {
      showNotice(error instanceof Error && error.message ? `No se pudo exportar: ${error.message}` : 'No se pudo exportar la imagen.');
    } finally {
      setBusy(false);
    }
  }

  async function importJson(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ''; // permite volver a elegir el mismo archivo
    if (!file) return;
    showNotice(importTrazoFile(await file.text(), file.name));
  }

  return (
    <>
      <DropdownMenu
        label="Archivo"
        triggerClassName={(open) => `flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium transition-colors disabled:opacity-50 ${open ? 'bg-accent-soft text-accent' : 'text-ink-600 hover:bg-raised hover:text-ink-900'}`}
        trigger={() => (
          <>
            <span className="sm:hidden"><FontAwesomeIcon icon={faFile} className="text-xs" aria-hidden /></span>
            <span className="hidden items-center gap-1.5 sm:flex">
              {busy ? 'Exportando…' : 'Archivo'}
              <FontAwesomeIcon icon={faChevronDown} className="text-[9px]" />
            </span>
          </>
        )}
      >
        {(close) => (
          <>
            <MenuSection title="Diagrama">
              <MenuItem icon={faFolderOpen} label="Nuevo o abrir…" hint="En blanco, tus diagramas o un ejemplo" onClick={() => { close(); useUiStore.getState().setGalleryOpen(true); }} />
              <MenuItem icon={faPenRuler} label="Lienzo rápido" hint="Para dibujar algo de una vez; no se guarda" onClick={() => { close(); openScratchCanvas(); }} />
              <MenuItem icon={faFileImport} label="Importar…" hint="Un diagrama (.json) o un proyecto completo (.trazo-project); se reconoce solo" onClick={() => { close(); fileInputRef.current?.click(); }} />
              <MenuItem icon={faClockRotateLeft} label="Versiones…" hint="Guarda una foto, compárala con lo actual o vuelve a ella" disabled={!current() || isScratch(current()?.id)} onClick={() => { close(); openScreen({ kind: 'versions' }); }} />
            </MenuSection>
            <MenuSection title="Exportar">
              <MenuItem icon={faFileImage} label="Imagen…" hint="PNG o SVG, con fondo claro, oscuro o transparente" disabled={!current()} onClick={() => { close(); setExporting(true); }} />
              <MenuItem icon={faFileArrowDown} label="Diagrama (.json)" hint="Para respaldarlo o abrirlo en otro equipo" disabled={!current()} onClick={() => { close(); exportJson(); }} />
              {TEXT_FORMATS.map((format) => (
                <MenuItem
                  key={format.value}
                  icon={faFileCode}
                  label={`${format.label} (.${format.extension})`}
                  hint={textHint(format.value)}
                  disabled={!current()}
                  onClick={() => { close(); exportText(format.value); }}
                />
              ))}
            </MenuSection>
          </>
        )}
      </DropdownMenu>
      {exporting && <ExportDialog title={current()?.name ?? ''} onCancel={() => setExporting(false)} onExport={(options) => void exportAs(options)} />}
      <input ref={fileInputRef} type="file" accept={TRAZO_FILE_ACCEPT} className="hidden" onChange={importJson} />
    </>
  );
}

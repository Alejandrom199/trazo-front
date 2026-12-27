import { useReactFlow } from '@xyflow/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { openFrameStrip, playFrameStrip } from '@/canvas/frameStrip';
import { selectGroup } from '@/canvas/groupActions';
import { useAddArtifactAtCenter } from '@/canvas/placeArtifact';
import { useActiveModule } from '@/canvas/useActiveModule';
import { diagramToJson, downloadText, toFileName } from '@/ui/files/fileTransfer';
import { createFrames } from '@/ui/frames/createFrames';
import { navigate, openScreen, useRoute } from '@/ui/navigation/route';
import { pickTrazoFile } from '@/ui/files/pickTrazoFile';
import { openSampleProject } from '@/ui/projects/projectActions';
import { usePersistenceStore } from '@/core/persistence/persistenceStore';
import { searchProject, type Diagram, type SearchHit } from '@/core/model';
import { diagramRegistry, originOf } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { useProjectStore } from '@/core/store/projectStore';
import { useDialogBehavior } from '@/ui/dialogs/useDialogBehavior';
import { useUiStore } from '@/ui/uiStore';
import { autoLayoutWithModule, canAutoLayout } from '@/diagrams/shared/autoLayoutModule';
import { filterCommands, type CommandItem } from './commandSearch';

interface Runnable extends CommandItem {
  run: () => void;
}

/** Ctrl+K: artefactos, diagramas, acciones, guías y el proyecto abierto. */
export function CommandPalette() {
  const open = useUiStore((state) => state.commandPaletteOpen);
  const setOpen = useUiStore((state) => state.setCommandPaletteOpen);
  const module = useActiveModule();
  const addAtCenter = useAddArtifactAtCenter();
  const summaries = usePersistenceStore((state) => state.summaries);
  const project = useProjectStore((state) => state.project);
  const route = useRoute();
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), [setOpen]);
  useDialogBehavior(open, dialogRef, close);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        const next = !useUiStore.getState().commandPaletteOpen;
        setOpen(next);
        if (next) setQuery('');
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setOpen]);

  // Búsqueda en el contenido: todos los diagramas guardados (el abierto, con sus
  // últimos cambios) y los requisitos y casos de prueba del proyecto abierto.
  const openDiagram = useDiagramStore((state) => state.diagram);
  const { fitView } = useReactFlow();
  const savedDiagrams = useMemo(() => {
    if (!open) return [];
    const repository = usePersistenceStore.getState().repository;
    return summaries.map((summary) => repository?.load(summary.id)).filter((diagram): diagram is Diagram => Boolean(diagram));
  }, [open, summaries]);
  const contentItems = useMemo((): Runnable[] => {
    if (!open || query.trim().length < 2) return [];
    const diagrams = [...(openDiagram ? [openDiagram] : []), ...savedDiagrams.filter((diagram) => diagram.id !== openDiagram?.id)];
    const hits = searchProject(
      {
        diagrams,
        requirements: project?.requirements,
        testCases: project?.testCases,
        artifactName: (diagram, type) => (diagramRegistry.has(diagram.diagramType) ? diagramRegistry.get(diagram.diagramType).artifacts.find((artifact) => artifact.type === type)?.name ?? '' : ''),
      },
      query,
    );
    const reveal = (hit: SearchHit) => {
      const target = diagrams.find((diagram) => diagram.id === hit.diagramId);
      if (target && target.id !== useDiagramStore.getState().diagram?.id) useDiagramStore.getState().openDiagram(target);
      if (hit.kind === 'node' || hit.kind === 'edge') {
        const edge = hit.kind === 'edge' ? target?.edges.find((item) => item.id === hit.elementId) : undefined;
        const nodeIds = hit.kind === 'node' ? [hit.elementId as string] : edge ? [edge.sourceId, edge.targetId] : [];
        useDiagramStore.getState().setSelection({ nodeIds: hit.kind === 'node' ? nodeIds : [], edgeIds: edge ? [edge.id] : [] });
        // Después de que el lienzo encuadre el diagrama recién abierto, se acerca a lo encontrado.
        window.setTimeout(() => void fitView({ nodes: nodeIds.map((id) => ({ id })), padding: 0.6, maxZoom: 1.2, duration: 300 }), 150);
      }
      if (hit.kind === 'testCase') useUiStore.getState().setInspectorTab('test');
    };
    const KIND: Record<SearchHit['kind'], string> = { diagram: 'Diagrama', node: 'Elemento', edge: 'Conexión', requirement: 'Requisito', testCase: 'Caso de prueba' };
    return hits.map((hit, index) => ({
      id: `content:${index}:${hit.kind}:${hit.elementId ?? hit.diagramId}`,
      group: `En el contenido · ${KIND[hit.kind]}`,
      label: hit.title,
      hint: [hit.diagramName && hit.kind !== 'diagram' ? `«${hit.diagramName}»` : '', `${hit.field}: ${hit.snippet}`].filter(Boolean).join(' · '),
      run: () => {
        setOpen(false);
        if (hit.kind === 'requirement') openScreen({ kind: 'requirements', requirementId: hit.elementId ?? null });
        else reveal(hit);
      },
    }));
  }, [open, query, openDiagram, savedDiagrams, project, fitView, setOpen]);

  const commands = useMemo(() => {
    const items: Runnable[] = [];
    const go = (run: () => void) => () => {
      run();
      setOpen(false);
    };
    if (module) {
      for (const artifact of module.artifacts) {
        if (!module.nodeKinds[artifact.type]) continue;
        const origin = originOf(module, artifact.type).title;
        items.push({
          id: `artifact:${artifact.type}`,
          group: 'Artefactos',
          label: artifact.name,
          hint: origin ? `De ${origin} · agregar al centro` : 'Agregar al centro del lienzo',
          keywords: `${artifact.umlName} ${origin ?? ''}`,
          run: go(() => addAtCenter(artifact.type)),
        });
      }
    }
    for (const group of openDiagram?.groups ?? []) {
      items.push({
        id: `group:${group.id}`,
        group: 'Grupos del diagrama',
        label: group.name,
        hint: `${group.id} · ${group.nodeIds.length} figuras`,
        run: go(() => {
          selectGroup(group.id);
          void fitView({ nodes: group.nodeIds.map((id) => ({ id })), padding: 0.4, maxZoom: 1.2, duration: 300 });
        }),
      });
    }
    for (const summary of summaries) {
      items.push({
        id: `saved:${summary.id}`,
        group: 'Diagramas guardados',
        label: summary.name || 'Sin título',
        hint: diagramRegistry.has(summary.diagramType) ? diagramRegistry.get(summary.diagramType).displayName : summary.diagramType,
        run: go(() => {
          const diagram = usePersistenceStore.getState().repository?.load(summary.id);
          if (diagram) useDiagramStore.getState().openDiagram(diagram);
        }),
      });
    }
    const projectIds = new Set(project?.diagramIds ?? []);
    for (const summary of summaries.filter((item) => projectIds.has(item.id))) {
      items.push({
        id: `project:${summary.id}`,
        group: 'Proyecto',
        label: summary.name || 'Sin título',
        hint: project?.name,
        run: go(() => {
          const diagram = usePersistenceStore.getState().repository?.load(summary.id);
          if (diagram) useDiagramStore.getState().openDiagram(diagram);
        }),
      });
    }
    items.push({ id: 'versions', group: 'Acciones', label: 'Versiones del diagrama', keywords: 'historial foto restaurar comparar volver entrega', run: go(() => openScreen({ kind: 'versions' })) });
    if (openDiagram && openDiagram.frames.length === 0) {
      items.push(
        { id: 'frames:comparison', group: 'Acciones', label: 'Comparar AS IS / TO BE', keywords: 'cuadros frames antes despues hoy futuro diferencias migracion', run: go(() => createFrames('comparison')) },
        { id: 'frames:animation', group: 'Acciones', label: 'Crear cuadros para animar', keywords: 'frames animacion diapositivas pasos reproducir', run: go(() => createFrames('animation')) },
      );
    } else if (openDiagram) {
      items.push({ id: 'frames:play', group: 'Acciones', label: 'Reproducir los cuadros', keywords: 'frames animacion play', run: go(() => module && playFrameStrip(openDiagram, module)) });
    }
    if (openDiagram && module?.howTo && openDiagram.frames.length === 0) {
      items.push({ id: 'how-to', group: 'Acciones', label: 'Ver cómo se hace', keywords: 'pasos paso a paso guia orden dibujar', run: go(() => openFrameStrip(openDiagram, module)) });
    }
    if (module && canAutoLayout(module)) {
      items.push({
        id: 'auto-layout',
        group: 'Acciones',
        label: 'Ordenar el diagrama automáticamente',
        keywords: 'ordenar acomodar organizar layout auto capas',
        run: go(() => useDiagramStore.getState().applyChange((diagram) => autoLayoutWithModule(diagram, module))),
      });
    }
    items.push(
      { id: 'new', group: 'Acciones', label: 'Nuevo diagrama', keywords: 'archivo galeria', run: go(() => useUiStore.getState().setGalleryOpen(true)) },
      { id: 'import', group: 'Acciones', label: 'Importar un proyecto o un diagrama', keywords: 'archivo abrir trazo-project json cargar', run: go(() => pickTrazoFile(({ message }) => useUiStore.getState().showNotice(message))) },
      { id: 'validate', group: 'Acciones', label: 'Validar', keywords: 'problemas', run: go(() => useUiStore.getState().setInspectorTab('problems')) },
      { id: 'narrate', group: 'Acciones', label: 'Probar el diagrama', keywords: 'narración narrar explicar recorrido simular escenarios casos de prueba', run: go(() => useUiStore.getState().setInspectorTab('test')) },
      {
        id: 'export',
        group: 'Acciones',
        label: 'Exportar JSON',
        keywords: 'archivo',
        run: go(() => {
          const diagram = useDiagramStore.getState().diagram;
          if (!diagram) return;
          downloadText(diagramToJson(diagram), `${toFileName(diagram.name)}.json`, 'application/json');
          useUiStore.getState().noteExport();
        }),
      },
      {
        id: 'theme',
        group: 'Acciones',
        label: 'Cambiar tema',
        keywords: 'oscuro claro',
        run: go(() => {
          const theme = useUiStore.getState().theme;
          useUiStore.getState().setTheme(theme === 'dark' ? 'light' : 'dark');
        }),
      },
      { id: 'learn', group: 'Aprender', label: 'Abrir Aprender', run: go(() => navigate({ page: 'learn' })) },
      { id: 'flow', group: 'Aprender', label: 'Flow UML (guía)', keywords: 'flow uml fases biblioteca digital', run: go(() => navigate({ page: 'learn-flow' })) },
      { id: 'learn-spec', group: 'Aprender', label: 'Requisitos y casos de uso (guía)', keywords: 'requisitos funcional no funcional regla negocio caso de uso ficha casos de prueba', run: go(() => navigate({ page: 'learn-spec', section: null })) },
      {
        id: 'sample-project',
        group: 'Aprender',
        label: 'Proyecto de ejemplo',
        keywords: 'biblioteca digital ejemplo proyecto',
        run: go(() => {
          if (openSampleProject()) navigate({ page: 'editor' });
        }),
      },
    );
    if (route.page === 'editor') {
      items.push({ id: 'shortcuts', group: 'Acciones', label: 'Atajos de teclado', keywords: 'teclas teclado atajos ayuda ?', run: go(() => useUiStore.getState().setShortcutsOpen(true)) });
      items.push({ id: 'tutorial', group: 'Acciones', label: 'Tutorial de 5 minutos', keywords: 'tutorial ayuda empezar', run: go(() => useUiStore.getState().restartTutorial()) });
    }
    for (const entry of diagramRegistry.list()) {
      items.push({
        id: `guide:${entry.diagramType}`,
        group: 'Aprender',
        label: entry.displayName,
        hint: entry.maturity === 'preview' ? 'Vista previa' : 'Guía',
        run: go(() => navigate({ page: 'learn-diagram', diagramType: entry.diagramType })),
      });
    }
    return items;
  }, [addAtCenter, fitView, module, openDiagram, project, route.page, setOpen, summaries]);

  const visible = [...filterCommands(commands, query), ...contentItems];
  const selected = visible[Math.min(cursor, Math.max(visible.length - 1, 0))];

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-black/40 p-4 pt-[12vh]" onMouseDown={(event) => event.target === event.currentTarget && close()}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label="Buscar" tabIndex={-1} className="flex max-h-[min(520px,70dvh)] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-panel">
        <input
          autoFocus
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setCursor(0);
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setCursor((value) => Math.min(value + 1, visible.length - 1));
            } else if (event.key === 'ArrowUp') {
              event.preventDefault();
              setCursor((value) => Math.max(value - 1, 0));
            } else if (event.key === 'Enter' && selected) {
              event.preventDefault();
              selected.run();
            }
          }}
          placeholder="Buscar artefactos, diagramas, acciones o dentro de todo tu trabajo…"
          aria-label="Buscar"
          className="border-b border-line bg-transparent px-4 py-3 text-sm text-ink-900 outline-none placeholder:text-ink-400"
        />
        <ul className="min-h-0 flex-1 overflow-y-auto p-2" role="listbox">
          {visible.length === 0 && <li className="px-3 py-6 text-center text-sm text-ink-600">No hay resultados.</li>}
          {visible.map((item, index) => (
            <li key={item.id}>
              <button
                type="button"
                role="option"
                aria-selected={item.id === selected?.id}
                onMouseEnter={() => setCursor(index)}
                onClick={item.run}
                className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left ${item.id === selected?.id ? 'bg-accent-soft text-accent' : 'text-ink-900 hover:bg-raised'}`}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{item.label}</span>
                  <span className="block truncate text-[11px] text-ink-400">{item.group}{item.hint ? ` · ${item.hint}` : ''}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

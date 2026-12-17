import { useSyncExternalStore } from 'react';
import { isSpecLessonId, type DiagramType, type SpecLessonId } from '@/core/model';

/**
 * Navegación mínima por la parte "#" de la URL, sin librería de rutas:
 *   #/                     → editor
 *   #/mapa, #/requisitos[/id], #/ers, #/versiones, #/caso-de-uso/nodo
 *                          → el editor con esa pantalla del proyecto encima
 *   #/aprender             → página Aprender (tarjetas de diagramas)
 *   #/aprender/activity    → guía de un tipo de diagrama
 *   #/aprender/activity/decision → esa guía, abierta en la ficha de un artefacto
 *   #/aprender/flow-uml    → recorrido UML en ingeniería de software
 *   #/aprender/especificar[/parte] → lección de requisitos y casos de uso (en una parte)
 * Al vivir en la URL, los botones Atrás/Adelante del navegador funcionan solos.
 */
/** Pantallas que se abren sobre el editor (este sigue montado debajo). */
export type Screen =
  | { kind: 'map' }
  | { kind: 'requirements'; requirementId: string | null }
  | { kind: 'ers' }
  | { kind: 'versions' }
  | { kind: 'useCase'; nodeId: string };

export type Route =
  | { page: 'editor'; screen?: Screen }
  | { page: 'learn' }
  | { page: 'learn-flow' }
  | { page: 'learn-spec'; section: SpecLessonId | null }
  | { page: 'learn-diagram'; diagramType: DiagramType; artifactType?: string };

export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] !== 'aprender') {
    const screen = parseScreen(parts);
    return screen ? { page: 'editor', screen } : { page: 'editor' };
  }
  if (parts[1] === 'flow-uml') return { page: 'learn-flow' };
  if (parts[1] === 'especificar') return { page: 'learn-spec', section: isSpecLessonId(parts[2]) ? parts[2] : null };
  const diagramType = parts[1];
  if (!diagramType) return { page: 'learn' };
  return parts[2]
    ? { page: 'learn-diagram', diagramType: diagramType as DiagramType, artifactType: decodeURIComponent(parts[2]) }
    : { page: 'learn-diagram', diagramType: diagramType as DiagramType };
}

function parseScreen([name, id]: string[]): Screen | null {
  switch (name) {
    case 'mapa':
      return { kind: 'map' };
    case 'requisitos':
      return { kind: 'requirements', requirementId: id ? decodeURIComponent(id) : null };
    case 'ers':
      return { kind: 'ers' };
    case 'versiones':
      return { kind: 'versions' };
    case 'caso-de-uso':
      return id ? { kind: 'useCase', nodeId: decodeURIComponent(id) } : null;
    default:
      return null;
  }
}

function screenToHash(screen: Screen): string {
  switch (screen.kind) {
    case 'map':
      return '#/mapa';
    case 'requirements':
      return screen.requirementId ? `#/requisitos/${encodeURIComponent(screen.requirementId)}` : '#/requisitos';
    case 'ers':
      return '#/ers';
    case 'versions':
      return '#/versiones';
    case 'useCase':
      return `#/caso-de-uso/${encodeURIComponent(screen.nodeId)}`;
  }
}

export function routeToHash(route: Route): string {
  switch (route.page) {
    case 'editor':
      return route.screen ? screenToHash(route.screen) : '#/';
    case 'learn':
      return '#/aprender';
    case 'learn-flow':
      return '#/aprender/flow-uml';
    case 'learn-spec':
      return route.section ? `#/aprender/especificar/${route.section}` : '#/aprender/especificar';
    case 'learn-diagram':
      return route.artifactType ? `#/aprender/${route.diagramType}/${encodeURIComponent(route.artifactType)}` : `#/aprender/${route.diagramType}`;
  }
}

export function navigate(route: Route): void {
  window.location.hash = routeToHash(route);
}

/** Aviso propio: pushState y replaceState no disparan hashchange. */
const ROUTE_CHANGED = 'trazo:route';
/** Marca de las entradas del historial que abrió la app: cerrar puede volver atrás. */
const OPENED_IN_APP = 'trazo.screen';

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  window.addEventListener('popstate', onChange);
  window.addEventListener(ROUTE_CHANGED, onChange);
  return () => {
    window.removeEventListener('hashchange', onChange);
    window.removeEventListener('popstate', onChange);
    window.removeEventListener(ROUTE_CHANGED, onChange);
  };
}

/**
 * Abre una pantalla del proyecto sobre el editor. Queda en el historial: Atrás
 * la cierra (o vuelve a la pantalla anterior, si se abrió desde otra).
 */
export function openScreen(screen: Screen): void {
  window.history.pushState({ [OPENED_IN_APP]: true }, '', routeToHash({ page: 'editor', screen }));
  window.dispatchEvent(new Event(ROUTE_CHANGED));
}

/**
 * Cierra la pantalla abierta. Si la abrió la app, equivale a Atrás (así el
 * historial no se llena de idas y vueltas); si se llegó por un enlace, deja el
 * editor sin agregar una entrada.
 */
export function closeScreen(): void {
  if (parseRoute(window.location.hash).page !== 'editor') return;
  if ((window.history.state as Record<string, unknown> | null)?.[OPENED_IN_APP]) {
    window.history.back();
    return;
  }
  window.history.replaceState(null, '', routeToHash({ page: 'editor' }));
  window.dispatchEvent(new Event(ROUTE_CHANGED));
}

/** Ruta actual; el componente se vuelve a pintar cuando cambia. */
export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => '');
  return parseRoute(hash);
}

/** La pantalla abierta sobre el editor, si es del tipo pedido. */
export function useScreen<K extends Screen['kind']>(kind: K): Extract<Screen, { kind: K }> | null {
  const route = useRoute();
  return route.page === 'editor' && route.screen?.kind === kind ? (route.screen as Extract<Screen, { kind: K }>) : null;
}

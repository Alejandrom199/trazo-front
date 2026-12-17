import { describe, expect, it } from 'vitest';
import { parseRoute, routeToHash, type Route } from './route';

describe('rutas por hash', () => {
  it.each<[string, Route]>([
    ['', { page: 'editor' }],
    ['#/', { page: 'editor' }],
    ['#/otra-cosa', { page: 'editor' }],
    ['#/mapa', { page: 'editor', screen: { kind: 'map' } }],
    ['#/requisitos', { page: 'editor', screen: { kind: 'requirements', requirementId: null } }],
    ['#/requisitos/r-1', { page: 'editor', screen: { kind: 'requirements', requirementId: 'r-1' } }],
    ['#/ers', { page: 'editor', screen: { kind: 'ers' } }],
    ['#/versiones', { page: 'editor', screen: { kind: 'versions' } }],
    ['#/caso-de-uso/n%201', { page: 'editor', screen: { kind: 'useCase', nodeId: 'n 1' } }],
    ['#/caso-de-uso', { page: 'editor' }],
    ['#/aprender', { page: 'learn' }],
    ['#/aprender/', { page: 'learn' }],
    ['#/aprender/flow-uml', { page: 'learn-flow' }],
    ['#/aprender/especificar', { page: 'learn-spec', section: null }],
    ['#/aprender/especificar/caso-de-uso', { page: 'learn-spec', section: 'caso-de-uso' }],
    ['#/aprender/especificar/inventada', { page: 'learn-spec', section: null }],
    ['#/aprender/activity', { page: 'learn-diagram', diagramType: 'activity' }],
    ['#/aprender/activity/decision', { page: 'learn-diagram', diagramType: 'activity', artifactType: 'decision' }],
  ])('«%s» es %j', (hash, route) => {
    expect(parseRoute(hash)).toEqual(route);
  });

  it.each<Route>([{ page: 'editor' }, { page: 'editor', screen: { kind: 'requirements', requirementId: 'r 1' } }, { page: 'editor', screen: { kind: 'useCase', nodeId: 'n/2' } }, { page: 'editor', screen: { kind: 'map' } }, { page: 'learn' }, { page: 'learn-flow' }, { page: 'learn-spec', section: null }, { page: 'learn-spec', section: 'funcional' }, { page: 'learn-diagram', diagramType: 'activity' }, { page: 'learn-diagram', diagramType: 'class', artifactType: 'association' }])(
    'Ida y vuelta: %j',
    (route) => {
      expect(parseRoute(routeToHash(route))).toEqual(route);
    },
  );
});

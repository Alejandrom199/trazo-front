import { Component, lazy, Suspense, useState, type ComponentType, type ReactNode } from 'react';

interface OnDemandOptions {
  /** Cómo salir de la pantalla si no se pudo cargar. */
  onClose: () => void;
  /** Qué se ve mientras llega el código. */
  loading?: ReactNode;
}

/**
 * Pantalla cuyo código se descarga al montarla. `lazy` recuerda los fallos para
 * siempre: por eso, al reintentar o al volver a abrirla, se crea uno nuevo.
 */
export function onDemand<P extends object>(load: () => Promise<ComponentType<P>>, { onClose, loading = null }: OnDemandOptions) {
  let failed = false;
  const create = () =>
    lazy(() =>
      load().then(
        (screen) => ({ default: screen as ComponentType<object> }),
        (error: unknown) => {
          failed = true;
          throw error;
        },
      ),
    );
  let latest = create();
  const available = () => {
    if (failed) {
      failed = false;
      latest = create();
    }
    return latest;
  };

  return function OnDemandScreen(props: P) {
    const [Screen, setScreen] = useState(available);
    const [attempt, setAttempt] = useState(0);
    const retry = () => {
      setScreen(available);
      setAttempt(attempt + 1);
    };
    return (
      <LoadBoundary key={attempt} fallback={<ScreenUnavailable onRetry={retry} onClose={onClose} />}>
        <Suspense fallback={loading}>
          <Screen {...props} />
        </Suspense>
      </LoadBoundary>
    );
  };
}

/** Sin esto, una pantalla que falla desmonta la app entera, con lo que hubiera sin guardar. */
class LoadBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function ScreenUnavailable({ onRetry, onClose }: { onRetry: () => void; onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-canvas/90 p-4">
      <div role="alert" className="w-full max-w-sm rounded-xl border border-line bg-surface p-5 text-center shadow-panel">
        <p className="text-sm font-semibold text-ink-900">No se pudo abrir esta pantalla</p>
        <p className="mt-1.5 text-xs leading-relaxed text-ink-600">
          {navigator.onLine
            ? 'Vuelve a intentarlo. Si sigue igual, guarda tu diagrama y recarga la página.'
            : 'No hay conexión y esta pantalla todavía no estaba guardada en el equipo. Conéctate y vuelve a intentarlo.'}{' '}
          Tu diagrama sigue abierto.
        </p>
        <div className="mt-4 flex justify-center gap-2">
          <button type="button" onClick={onRetry} className="rounded-md bg-accent px-3 py-2 text-xs font-medium text-white hover:bg-brand">Reintentar</button>
          <button type="button" onClick={onClose} className="rounded-md px-3 py-2 text-xs font-medium text-ink-600 hover:bg-raised hover:text-ink-900">Volver al editor</button>
        </div>
      </div>
    </div>
  );
}

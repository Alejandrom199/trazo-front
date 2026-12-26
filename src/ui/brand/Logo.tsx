/**
 * Logo de Trazo Diagram: un nodo de inicio y un trazo que termina en flecha (el
 * «trazo» de un flujo), en una pegatina plástica con su borde blanco, brillo y sombra.
 * Es el mismo dibujo que public/favicon.svg: si cambia uno, cambia el otro. Sus colores
 * no siguen el tema, porque el borde blanco ya lo separa de cualquier fondo.
 */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="11 13 140 140" role="img" aria-label="Trazo Diagram">
      <g transform="rotate(-5 80 80)">
        {/* Sombra, canto y vinilo blanco. */}
        <rect x="21" y="26" width="124" height="124" rx="36" fill="#1c0830" opacity=".2" />
        <rect x="16.5" y="16.5" width="127" height="127" rx="37" fill="#cfc6d6" />
        <rect x="18" y="18" width="124" height="124" rx="35.5" fill="#fff" />
        {/* El color, con su lado oscuro abajo y el reflejo arriba. */}
        <rect x="28" y="28" width="104" height="104" rx="26" fill="#5f1a91" />
        <rect x="28" y="28" width="104" height="100" rx="26" fill="#9333d6" />
        <path d="M28 74V54a26 26 0 0 1 26-26h52a26 26 0 0 1 26 26v4C104 50 62 54 28 74z" fill="#fff" opacity=".2" />
        <circle cx="60" cy="60" r="11.5" fill="#fff" />
        <g fill="none" stroke="#fff" strokeLinecap="round" strokeLinejoin="round">
          <path d="M81 60h7a10 10 0 0 1 10 10v28M83 88l15 15 15-15" strokeWidth="9" />
          <path d="M36 58a20 20 0 0 1 16-20" strokeWidth="4" opacity=".75" />
        </g>
      </g>
    </svg>
  );
}

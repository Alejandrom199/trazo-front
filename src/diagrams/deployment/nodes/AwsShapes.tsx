import { faCloud, faLock, faLockOpen, faNetworkWired, type IconDefinition } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { CONTAINER_GRIP_CLASS, readSelectProperty, type ArtifactNodeProps } from '@/core/registry';
import { SHAPE_FILL, STROKE_SELECTED, STROKE_WIDTH, strokeFor } from '@/diagrams/shared/shapeStyles';
import { AWS_SERVICES } from '../aws';
import { subnetAccess } from '../properties';

/** Servicio de AWS: icono sobre el color de su familia, su nombre y, si es otro, el servicio. En miniatura, solo el icono. */
export function AwsServiceShape({ node, selected, label, editing, preview }: ArtifactNodeProps) {
  const { service, icon, color } = AWS_SERVICES[node.artifactType]!;
  if (preview) return <IconTile icon={icon} color={color} className="mx-auto h-full text-sm" />;
  const isRenamed = editing || node.label.trim() !== service;
  return (
    <div
      className="flex size-full flex-col items-center justify-center gap-1.5 overflow-hidden rounded-xl px-2 text-center"
      style={{ border: `${STROKE_WIDTH}px solid ${strokeFor(selected)}`, background: SHAPE_FILL }}
    >
      <IconTile icon={icon} color={color} className="h-9 text-base" />
      <div className="w-full text-[12px] leading-tight font-semibold text-ink-900">
        {label}
        {isRenamed && <span className="block text-[10px] font-normal text-ink-600">{service}</span>}
      </div>
    </div>
  );
}

function IconTile({ icon, color, className }: { icon: IconDefinition; color: string; className: string }) {
  return (
    <span className={`flex aspect-square shrink-0 items-center justify-center rounded-lg text-white ${className}`} style={{ background: color }}>
      <FontAwesomeIcon icon={icon} />
    </span>
  );
}

interface ZoneLook {
  icon: IconDefinition;
  color: string;
  dashed?: boolean;
  /** Con fondo de su color, en vez de borde. */
  filled?: boolean;
}

const Zone = ({ selected, label, preview, look: { icon, color, dashed = false, filled = false } }: ArtifactNodeProps & { look: ZoneLook }) => (
  <div
    className={`${CONTAINER_GRIP_CLASS} relative size-full rounded-md`}
    style={{
      border: `${STROKE_WIDTH}px ${dashed ? 'dashed' : 'solid'} ${selected ? STROKE_SELECTED : filled ? 'transparent' : color}`,
      background: filled ? `color-mix(in oklch, ${color} 14%, transparent)` : undefined,
    }}
  >
    <div className="absolute top-0 left-0 flex max-w-full items-center gap-2 pr-3">
      <span className={`flex shrink-0 items-center justify-center rounded-br-md text-white ${preview ? 'size-3.5 text-[7px]' : 'size-7 text-xs'}`} style={{ background: color }}>
        <FontAwesomeIcon icon={icon} />
      </span>
      {!preview && <span className="min-w-0 truncate text-[13px] font-semibold text-ink-900">{label}</span>}
    </div>
  </div>
);

export const AwsRegionShape = (props: ArtifactNodeProps) => <Zone {...props} look={{ icon: faCloud, color: 'var(--color-mark-teal)', dashed: true }} />;
export const AwsVpcShape = (props: ArtifactNodeProps) => <Zone {...props} look={{ icon: faNetworkWired, color: 'var(--color-mark-purple)' }} />;

export function AwsSubnetShape(props: ArtifactNodeProps) {
  const isPublic = readSelectProperty(props.node, subnetAccess) === 'public';
  return <Zone {...props} look={{ icon: isPublic ? faLockOpen : faLock, color: isPublic ? 'var(--color-mark-green)' : 'var(--color-mark-blue)', filled: true }} />;
}

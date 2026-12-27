import type { SelectPropertyDefinition } from '@/core/registry';

/** Si una subred se alcanza desde internet. */
export const subnetAccess: SelectPropertyDefinition = {
  kind: 'select',
  key: 'access',
  label: 'Acceso',
  defaultValue: 'private',
  options: [
    { value: 'public', label: 'Pública' },
    { value: 'private', label: 'Privada' },
  ],
  hint: 'La pública se alcanza desde internet; la privada, solo desde dentro de la VPC.',
};

import { Badge } from './Badge';

const STATUS_MAP = {
  online: { variant: 'success', dot: 'bg-emerald-500', text: 'Online' },
  connected: { variant: 'success', dot: 'bg-emerald-500', text: 'Connected' },
  checking: { variant: 'warning', dot: 'bg-amber-500', text: 'Checking' },
  offline: { variant: 'danger', dot: 'bg-rose-500', text: 'Offline' },
  disconnected: { variant: 'danger', dot: 'bg-rose-500', text: 'Disconnected' },
};

export function StatusBadge({ status, label }) {
  const config = STATUS_MAP[status] || STATUS_MAP.offline;
  return (
    <Badge variant={config.variant}>
      <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
      <span>{label || config.text}</span>
    </Badge>
  );
}

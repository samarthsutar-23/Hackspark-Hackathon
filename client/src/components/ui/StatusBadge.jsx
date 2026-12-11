import { Badge } from './Badge';

const STATUS_MAP = {
  online: { variant: 'success', dot: 'bg-emerald-500', text: 'Online', live: true },
  connected: { variant: 'success', dot: 'bg-emerald-500', text: 'Connected', live: true },
  checking: { variant: 'warning', dot: 'bg-amber-500', text: 'Checking', live: true },
  offline: { variant: 'danger', dot: 'bg-rose-500', text: 'Offline', live: false },
  disconnected: { variant: 'danger', dot: 'bg-rose-500', text: 'Disconnected', live: false },
};

export function StatusBadge({ status, label }) {
  const config = STATUS_MAP[status] || STATUS_MAP.offline;
  return (
    <Badge variant={config.variant}>
      <span className="relative flex h-2 w-2">
        {config.live ? (
          <span
            className={`absolute inset-0 rounded-full ${config.dot}`}
            style={{ animation: 'ping-ring 1.6s ease-out infinite' }}
          />
        ) : null}
        <span className={`relative h-2 w-2 rounded-full ${config.dot}`} />
      </span>
      <span>{label || config.text}</span>
    </Badge>
  );
}

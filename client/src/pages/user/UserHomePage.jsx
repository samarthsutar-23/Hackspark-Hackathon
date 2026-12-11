import { Clock, RefreshCw, Ticket } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardContent, CardHeader } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatusBadge } from '../../components/ui/StatusBadge';

export function UserHomePage() {
  const { backend, mlService, socketConnected, refreshStatus } =
    useOutletContext();

  return (
    <div className="space-y-8">
      <PageHeader
        title="User Queue Portal"
        description="Customer-facing interface foundation for joining queues and viewing AI-predicted wait times."
        actions={
          <Button variant="secondary" size="sm" onClick={refreshStatus}>
            <RefreshCw className="h-4 w-4" />
            <span>Refresh Status</span>
          </Button>
        }
      />

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader
            title="Queue Check-In Module"
            description="Self-service token generation and queue entry flow."
            action={<Badge variant="brand">Module Slot</Badge>}
          />
          <CardContent>
            <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <Ticket className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-900">
                  Check-in workflow not yet implemented
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  This area is reserved for service selection, token issuance, and
                  live ticket status tracking.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="Predicted Wait-Time View"
            description="Real-time ML wait-time estimate and queue position updates."
            action={<Badge variant="brand">Module Slot</Badge>}
          />
          <CardContent>
            <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-900">
                  Prediction display not yet implemented
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Real-time Socket.IO queue updates and Scikit-learn prediction
                  outputs will appear here.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Service Connectivity"
          description="Live health checks against the local Express API, Socket.IO server, and FastAPI ML service."
        />
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3">
              <span className="text-sm font-medium text-slate-700">
                Backend API
              </span>
              <StatusBadge status={backend.status} />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3">
              <span className="text-sm font-medium text-slate-700">
                Socket.IO Stream
              </span>
              <StatusBadge
                status={socketConnected ? 'connected' : 'disconnected'}
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3">
              <span className="text-sm font-medium text-slate-700">
                ML Service
              </span>
              <StatusBadge status={mlService.status} />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

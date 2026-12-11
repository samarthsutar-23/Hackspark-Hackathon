import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center">
      <p className="text-sm font-semibold text-indigo-600">404</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
        Page not found
      </h1>
      <p className="mt-2 text-sm text-slate-500">
        The requested route does not exist in this application.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Link to="/">
          <Button>Go to User Interface</Button>
        </Link>
        <Link to="/admin">
          <Button variant="secondary">Go to Admin Dashboard</Button>
        </Link>
      </div>
    </div>
  );
}

import { Bell, CheckCircle2, User as UserIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import { useAuth } from '../context/AuthContext';

export function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const { openAuth } = useOutletContext();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [defaultTravelMinutes, setDefaultTravelMinutes] = useState(15);
  const [prefs, setPrefs] = useState({
    inApp: true,
    departureAlert: true,
    delayAlert: true,
    emailEnabled: false,
    smsEnabled: false,
  });
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    if (!user) return;
    setName(user.name || '');
    setPhone(user.phone || '');
    setDefaultTravelMinutes(user.defaultTravelMinutes || 15);
    if (user.notificationPreferences) {
      setPrefs(user.notificationPreferences);
    }
  }, [user]);

  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <UserIcon className="mx-auto h-10 w-10 text-indigo-600" />
        <h1 className="mt-3 text-lg font-semibold text-slate-900">
          Sign in to manage your profile
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Save your default travel duration and smart notification preferences.
        </p>
        <Button className="mt-5" onClick={() => openAuth('login')}>
          Sign In / Sign Up
        </Button>
      </div>
    );
  }

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    try {
      await updateProfile({
        name,
        phone,
        defaultTravelMinutes: Number(defaultTravelMinutes),
        notificationPreferences: prefs,
      });
      setSavedMsg('Profile and notification preferences updated.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Profile & Alert Preferences"
        description="Configure your personal details, commute baseline, and smart turn notifications."
        actions={<Badge variant="brand">Role: {user.role}</Badge>}
      />

      {savedMsg ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700">
          <CheckCircle2 className="h-4 w-4" />
          {savedMsg}
        </div>
      ) : null}

      <form onSubmit={handleSave} className="space-y-6">
        <Card className="rounded-2xl">
          <CardHeader
            title="Account Information"
            description="Used to pre-fill virtual token bookings."
          />
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Email
              </label>
              <input
                type="email"
                disabled
                value={user.email}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Phone Number
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Default Travel Time (minutes)
              </label>
              <input
                type="number"
                min={1}
                max={180}
                value={defaultTravelMinutes}
                onChange={(e) => setDefaultTravelMinutes(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl">
          <CardHeader
            title="Smart Turn Notifications"
            description="Choose which real-time alerts QueueSense AI delivers."
            action={<Bell className="h-4 w-4 text-indigo-600" />}
          />
          <CardContent className="space-y-3">
            {[
              {
                key: 'inApp',
                label: 'In-app real-time alerts',
                desc: 'Instant Socket.IO alerts for booking, counter call, and delays.',
              },
              {
                key: 'departureAlert',
                label: 'Smart departure time reminders',
                desc: 'Notify when it is time to leave based on travel duration.',
              },
              {
                key: 'delayAlert',
                label: 'Queue delay notifications',
                desc: 'Alert if a counter pauses or queue slows unexpectedly.',
              },
              {
                key: 'emailEnabled',
                label: 'Email alerts (extensible channel)',
                desc: 'Opt in for future email turn notifications.',
              },
              {
                key: 'smsEnabled',
                label: 'SMS alerts (extensible channel)',
                desc: 'Opt in for future SMS turn reminders.',
              },
            ].map((item) => (
              <label
                key={item.key}
                className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-100 p-3 hover:bg-slate-50"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {item.label}
                  </p>
                  <p className="text-xs text-slate-500">{item.desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(prefs[item.key])}
                  onChange={(e) =>
                    setPrefs((p) => ({ ...p, [item.key]: e.target.checked }))
                  }
                  className="h-4 w-4 accent-indigo-600"
                />
              </label>
            ))}
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save Preferences'}
          </Button>
        </div>
      </form>
    </div>
  );
}

import { useState } from 'react';
import { Bell, CheckCircle2, Globe, Settings, Sliders, User } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Input,
  PageHeader,
  Select,
} from '../components/ui/primitives';

export interface UserSettings {
  name: string;
  email: string;
  homeHub: string;
  currency: 'USD' | 'EUR' | 'GBP' | 'JPY';
  preferredMode: 'train' | 'flight' | 'bus' | 'mixed';
  ecoPriority: boolean;
  notifyDisruptions: boolean;
  notifyBudgetAlerts: boolean;
  notifyGroupVotes: boolean;
}

const DEFAULT_SETTINGS: UserSettings = {
  name: 'Maya Chen',
  email: 'maya@trippivot.demo',
  homeHub: 'London LHR / St Pancras',
  currency: 'USD',
  preferredMode: 'train',
  ecoPriority: true,
  notifyDisruptions: true,
  notifyBudgetAlerts: true,
  notifyGroupVotes: true,
};

function loadSettings(): UserSettings {
  try {
    const raw = localStorage.getItem('trippivot_settings');
    if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return DEFAULT_SETTINGS;
}

const labelClass = 'mb-1.5 block text-xs font-semibold text-ink-600';
const hintClass = 'mt-1.5 text-[11px] leading-snug text-ink-400';
const checkboxClass = 'h-4 w-4 shrink-0 cursor-pointer rounded accent-brand-600';
const toggleRowClass =
  'flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-ink-200 bg-white px-3.5 py-3 transition-colors hover:border-brand-200 hover:bg-brand-50/40';

export function SettingsPage() {
  const [settings, setSettings] = useState<UserSettings>(loadSettings);
  const [saved, setSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem('trippivot_settings', JSON.stringify(settings));
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        eyebrow="Workspace"
        title="Settings"
        description="Manage your traveler profile, currency, routing preferences, and alert rules."
        icon={Settings}
        actions={<Badge tone="brand">Local Profile</Badge>}
      />

      {saved && (
        <Alert tone="success" title="Settings Saved">
          Your Yasta preferences have been updated.
        </Alert>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <Card className="space-y-5">
          <h3 className="flex items-center gap-2 text-base font-semibold text-ink-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-brand-100 bg-brand-50 text-brand-600">
              <User className="h-4 w-4" />
            </span>
            Profile
          </h3>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="settings-name">
                Full Name
              </label>
              <Input
                id="settings-name"
                value={settings.name}
                onChange={(e) => setSettings({ ...settings, name: e.target.value })}
              />
              <p className={hintClass}>Shown on shared itineraries and comments.</p>
            </div>
            <div>
              <label className={labelClass} htmlFor="settings-email">
                Email
              </label>
              <Input
                id="settings-email"
                type="email"
                value={settings.email}
                onChange={(e) => setSettings({ ...settings, email: e.target.value })}
              />
              <p className={hintClass}>Used for group invites and trip notifications.</p>
            </div>
          </div>
          <div>
            <label className={labelClass} htmlFor="settings-hub">
              Home Airport / Rail Hub
            </label>
            <Input
              id="settings-hub"
              value={settings.homeHub}
              onChange={(e) => setSettings({ ...settings, homeHub: e.target.value })}
            />
            <p className={hintClass}>Your default origin when planning new routes.</p>
          </div>
        </Card>

        <Card className="space-y-5">
          <h3 className="flex items-center gap-2 text-base font-semibold text-ink-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-cyan-100 bg-cyan-50 text-cyan-600">
              <Globe className="h-4 w-4" />
            </span>
            Currency & Travel Preferences
          </h3>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="settings-currency">
                Display Currency
              </label>
              <Select
                id="settings-currency"
                value={settings.currency}
                onChange={(e) =>
                  setSettings({ ...settings, currency: e.target.value as UserSettings['currency'] })
                }
              >
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="JPY">JPY (¥)</option>
              </Select>
              <p className={hintClass}>Applied to budgets and cost comparisons.</p>
            </div>
            <div>
              <label className={labelClass} htmlFor="settings-mode">
                Default Transport Mode
              </label>
              <Select
                id="settings-mode"
                value={settings.preferredMode}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    preferredMode: e.target.value as UserSettings['preferredMode'],
                  })
                }
              >
                <option value="train">High-Speed Rail</option>
                <option value="flight">Flight</option>
                <option value="mixed">Mixed Multi-Modal</option>
                <option value="bus">Express Coach</option>
              </Select>
              <p className={hintClass}>Preferred mode used to rank route options.</p>
            </div>
          </div>

          <label className={`${toggleRowClass} mt-1`}>
            <span className="flex items-center gap-2.5 text-sm text-ink-700">
              <Sliders className="h-4 w-4 shrink-0 text-brand-600" />
              Prioritize lower CO2 rail alternatives in SmartRoute Recovery
            </span>
            <input
              type="checkbox"
              checked={settings.ecoPriority}
              onChange={(e) => setSettings({ ...settings, ecoPriority: e.target.checked })}
              className={checkboxClass}
            />
          </label>
        </Card>

        <Card className="space-y-3">
          <h3 className="flex items-center gap-2 text-base font-semibold text-ink-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-amber-100 bg-amber-50 text-amber-600">
              <Bell className="h-4 w-4" />
            </span>
            Notifications
          </h3>
          <div className="space-y-2.5">
            {[
              ['notifyDisruptions', 'Disruption & missed-connection alerts'],
              ['notifyBudgetAlerts', 'Budget threshold & recovery cost impact alerts'],
              ['notifyGroupVotes', 'Group trip votes and comment notifications'],
            ].map(([key, label]) => (
              <label key={key} className={toggleRowClass}>
                <span className="text-sm text-ink-700">{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(settings[key as keyof UserSettings])}
                  onChange={(e) =>
                    setSettings({ ...settings, [key]: e.target.checked })
                  }
                  className={checkboxClass}
                />
              </label>
            ))}
          </div>
        </Card>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <span className="text-[11px] text-ink-400">Saved to this device only.</span>
          <Button type="submit">
            <CheckCircle2 className="h-4 w-4" /> Save Settings
          </Button>
        </div>
      </form>
    </div>
  );
}

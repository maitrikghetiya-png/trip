import { useState } from 'react';
import { Bell, CheckCircle2, Globe, Sliders, User } from 'lucide-react';
import { Alert, Badge, Button, Card, Input, Select } from '../components/ui/primitives';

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
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold text-[#14213D]">Settings</h2>
          <p className="text-sm text-[#64748B]">
            Manage your traveler profile, currency, routing preferences, and alert rules.
          </p>
        </div>
        <Badge tone="indigo">Local Profile</Badge>
      </div>

      {saved && (
        <Alert tone="success" title="Settings Saved">
          Your Yatra preferences have been updated.
        </Alert>
      )}

      <form onSubmit={handleSave} className="space-y-5">
        <Card className="space-y-4">
          <h3 className="text-base font-semibold text-[#14213D] flex items-center gap-2">
            <User className="h-4 w-4 text-indigo-600" /> Profile
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-[#64748B] mb-1">Full Name</label>
              <Input
                value={settings.name}
                onChange={(e) => setSettings({ ...settings, name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">Email</label>
              <Input
                type="email"
                value={settings.email}
                onChange={(e) => setSettings({ ...settings, email: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-[#64748B] mb-1">Home Airport / Rail Hub</label>
            <Input
              value={settings.homeHub}
              onChange={(e) => setSettings({ ...settings, homeHub: e.target.value })}
            />
          </div>
        </Card>

        <Card className="space-y-4">
          <h3 className="text-base font-semibold text-[#14213D] flex items-center gap-2">
            <Globe className="h-4 w-4 text-cyan-600" /> Currency & Travel Preferences
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-[#64748B] mb-1">Display Currency</label>
              <Select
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
            </div>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">Default Transport Mode</label>
              <Select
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
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[#14213D] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={settings.ecoPriority}
              onChange={(e) => setSettings({ ...settings, ecoPriority: e.target.checked })}
              className="h-4 w-4 rounded border-[#E2E8F0] bg-white text-indigo-600"
            />
            <Sliders className="h-4 w-4 text-green-600" />
            Prioritize lower CO2 rail alternatives in SmartRoute Recovery
          </label>
        </Card>

        <Card className="space-y-3">
          <h3 className="text-base font-semibold text-[#14213D] flex items-center gap-2">
            <Bell className="h-4 w-4 text-amber-600" /> Notifications
          </h3>
          {[
            ['notifyDisruptions', 'Disruption & missed-connection alerts'],
            ['notifyBudgetAlerts', 'Budget threshold & recovery cost impact alerts'],
            ['notifyGroupVotes', 'Group trip votes and comment notifications'],
          ].map(([key, label]) => (
            <label key={key} className="flex items-center gap-2.5 text-sm text-[#14213D] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(settings[key as keyof UserSettings])}
                onChange={(e) =>
                  setSettings({ ...settings, [key]: e.target.checked })
                }
                className="h-4 w-4 rounded border-[#E2E8F0] bg-white text-indigo-600"
              />
              {label}
            </label>
          ))}
        </Card>

        <div className="flex justify-end">
          <Button type="submit">
            <CheckCircle2 className="h-4 w-4" /> Save Settings
          </Button>
        </div>
      </form>
    </div>
  );
}

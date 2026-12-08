-- Yatra PostgreSQL Schema

CREATE TABLE IF NOT EXISTS trips (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  origin TEXT NOT NULL,
  destination TEXT NOT NULL,
  origin_iata TEXT,
  destination_iata TEXT,
  origin_rail_code TEXT,
  destination_rail_code TEXT,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  budget_usd NUMERIC(12, 2) NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL DEFAULT 'planned',
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS segments (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  order_index INTEGER NOT NULL,
  mode TEXT NOT NULL,
  provider TEXT NOT NULL,
  carrier_code TEXT NOT NULL,
  origin TEXT NOT NULL,
  destination TEXT NOT NULL,
  departure_time TEXT NOT NULL,
  arrival_time TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL,
  cost_usd NUMERIC(12, 2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'scheduled',
  booking_ref TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS disruptions (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  -- Nullable + SET NULL: a disrupted segment may be replaced/removed during
  -- recovery, but the disruption record must survive so its approved recovery
  -- plan stays attached to the trip after a restart.
  segment_id TEXT REFERENCES segments(id) ON DELETE SET NULL,
  type TEXT NOT NULL,
  severity TEXT NOT NULL,
  delay_minutes INTEGER NOT NULL DEFAULT 0,
  reason TEXT NOT NULL,
  reported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS recovery_plans (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  -- Nullable + SET NULL for the same reason as disruptions.segment_id.
  disruption_id TEXT REFERENCES disruptions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'pending_approval',
  approved_by TEXT,
  approved_at TIMESTAMPTZ,
  selected_option_id TEXT,
  payload JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS expenses (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  amount_usd NUMERIC(12, 2) NOT NULL,
  paid_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS collaborators (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'traveler',
  avatar_color TEXT NOT NULL DEFAULT '#6366f1',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS trip_comments (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  message TEXT NOT NULL,
  recovery_option_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recovery_votes (
  plan_id TEXT NOT NULL REFERENCES recovery_plans(id) ON DELETE CASCADE,
  option_id TEXT NOT NULL,
  voter_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (plan_id, option_id, voter_name)
);

-- ---------------------------------------------------------------------------
-- Idempotent migrations for databases created before these changes.
-- These converge an existing install onto the schema above so a restart or
-- `npm run db:migrate` never leaves the old behavior in place.
-- ---------------------------------------------------------------------------
ALTER TABLE trips ADD COLUMN IF NOT EXISTS origin_iata TEXT;
ALTER TABLE trips ADD COLUMN IF NOT EXISTS destination_iata TEXT;
ALTER TABLE trips ADD COLUMN IF NOT EXISTS origin_rail_code TEXT;
ALTER TABLE trips ADD COLUMN IF NOT EXISTS destination_rail_code TEXT;

ALTER TABLE disruptions ALTER COLUMN segment_id DROP NOT NULL;
ALTER TABLE disruptions DROP CONSTRAINT IF EXISTS disruptions_segment_id_fkey;
ALTER TABLE disruptions
  ADD CONSTRAINT disruptions_segment_id_fkey
  FOREIGN KEY (segment_id) REFERENCES segments(id) ON DELETE SET NULL;

ALTER TABLE recovery_plans ALTER COLUMN disruption_id DROP NOT NULL;
ALTER TABLE recovery_plans DROP CONSTRAINT IF EXISTS recovery_plans_disruption_id_fkey;
ALTER TABLE recovery_plans
  ADD CONSTRAINT recovery_plans_disruption_id_fkey
  FOREIGN KEY (disruption_id) REFERENCES disruptions(id) ON DELETE SET NULL;

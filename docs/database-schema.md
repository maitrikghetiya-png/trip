# Database Schema — TripPivot SmartRoute

## Storage Strategy
- **Primary**: PostgreSQL 16+ (`pg` driver) configured via `DATABASE_URL`.
- **Fallback**: Seeded in-memory repository when PostgreSQL is not running locally.
- **Migrations & Seeding**: Managed via `npm run db:migrate` and `npm run db:seed`.

## Relational Tables

### 1. `trips`
| Column | Type | Notes |
| --- | --- | --- |
| `id` | `TEXT PRIMARY KEY` | e.g. `trip-euro-summit` |
| `title` | `TEXT NOT NULL` | Trip display name |
| `description` | `TEXT NOT NULL` | Summary |
| `origin` | `TEXT NOT NULL` | Origin city |
| `destination` | `TEXT NOT NULL` | Final destination city |
| `start_date` | `TEXT NOT NULL` | `YYYY-MM-DD` |
| `end_date` | `TEXT NOT NULL` | `YYYY-MM-DD` |
| `budget_usd` | `NUMERIC(12,2) NOT NULL` | Target budget |
| `currency` | `TEXT NOT NULL` | Default `'USD'` |
| `status` | `TEXT NOT NULL` | `planned \| active \| disrupted \| recovered \| completed` |
| `is_demo` | `BOOLEAN NOT NULL` | `TRUE` for simulated data |
| `created_at` | `TIMESTAMPTZ NOT NULL` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ NOT NULL` | Last update timestamp |

### 2. `itinerary_items` (segments)
| Column | Type | Notes |
| --- | --- | --- |
| `id` | `TEXT PRIMARY KEY` | Unique leg ID |
| `trip_id` | `TEXT REFERENCES trips(id) ON DELETE CASCADE` | Parent trip |
| `order_index` | `INTEGER NOT NULL` | Ordered leg position |
| `mode` | `TEXT NOT NULL` | `flight \| train \| bus \| mixed \| ferry` |
| `provider` | `TEXT NOT NULL` | Carrier name |
| `carrier_code` | `TEXT NOT NULL` | Flight/train/bus number |
| `origin` | `TEXT NOT NULL` | Departure hub |
| `destination` | `TEXT NOT NULL` | Arrival hub |
| `departure_time` | `TEXT NOT NULL` | ISO-8601 timestamp |
| `arrival_time` | `TEXT NOT NULL` | ISO-8601 timestamp |
| `duration_minutes` | `INTEGER NOT NULL` | Transit duration |
| `cost_usd` | `NUMERIC(12,2) NOT NULL` | Fare |
| `status` | `TEXT NOT NULL` | `scheduled \| delayed \| cancelled \| missed_connection \| recovered` |
| `booking_ref` | `TEXT` | Demo reference only |
| `is_demo` | `BOOLEAN NOT NULL` | `TRUE` for demo data |
| `notes` | `TEXT` | Optional notes |

### 3. `disruptions`
- `id`, `trip_id`, `itinerary_item_id`, `type`, `severity`, `delay_minutes`, `reason`, `reported_at`, `resolved`

### 4. `recovery_plans`
- `id`, `trip_id`, `disruption_id`, `created_at`, `status` (`pending_approval | approved | rejected`), `approved_by`, `approved_at`, `selected_option_id`, `payload JSONB`

### 5. `expenses`
- `id`, `trip_id`, `category`, `description`, `amount_usd`, `paid_by`, `created_at`

### 6. `collaborators`, `trip_comments`, & `recovery_votes`
- `collaborators`: `id`, `trip_id`, `name`, `email`, `role`, `avatar_color`, `joined_at`
- `trip_comments`: `id`, `trip_id`, `author_name`, `message`, `recovery_option_id`, `created_at`
- `recovery_votes`: `(plan_id, option_id, voter_name)` composite primary key

-- FarmLink AI — Relational Database Schema
-- Covers: Users, StandingCrops, PreBookings, EscrowMilestones (20% / 80%), GrowthUpdates

CREATE TABLE IF NOT EXISTS users (
  id              TEXT PRIMARY KEY,
  role            TEXT NOT NULL CHECK (role IN ('farmer', 'employee', 'buyer')),
  name            TEXT NOT NULL,
  email           TEXT NOT NULL UNIQUE,
  phone           TEXT NOT NULL,
  language        TEXT NOT NULL DEFAULT 'kn' CHECK (language IN ('en', 'kn', 'hi')),
  village         TEXT,
  district        TEXT,
  verified        BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS standing_crops (
  id                    TEXT PRIMARY KEY,
  farmer_id             TEXT NOT NULL REFERENCES users(id),
  farm_name             TEXT NOT NULL,
  crop_key              TEXT NOT NULL,
  title                 TEXT NOT NULL,
  category              TEXT NOT NULL,
  estimated_yield_kg    NUMERIC(10, 2) NOT NULL CHECK (estimated_yield_kg > 0),
  reserved_kg           NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (reserved_kg >= 0),
  price_per_kg          NUMERIC(10, 2) NOT NULL CHECK (price_per_kg > 0),
  mandi_price_per_kg    NUMERIC(10, 2),
  expected_harvest_date DATE NOT NULL,
  planting_date         DATE,
  village               TEXT NOT NULL,
  district              TEXT NOT NULL,
  status                TEXT NOT NULL DEFAULT 'growing' CHECK (status IN ('growing', 'ready_for_harvest', 'harvested', 'sold_out')),
  created_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS pre_bookings (
  id                  TEXT PRIMARY KEY,
  booking_no          TEXT NOT NULL UNIQUE,
  standing_crop_id    TEXT NOT NULL REFERENCES standing_crops(id),
  farmer_id           TEXT NOT NULL REFERENCES users(id),
  buyer_id            TEXT NOT NULL REFERENCES users(id),
  quantity_kg         NUMERIC(10, 2) NOT NULL CHECK (quantity_kg > 0),
  price_per_kg        NUMERIC(10, 2) NOT NULL CHECK (price_per_kg > 0),
  gross_amount        NUMERIC(12, 2) NOT NULL CHECK (gross_amount > 0),
  platform_fee_pct    NUMERIC(5, 2) NOT NULL DEFAULT 2.50,
  platform_fee_amount NUMERIC(12, 2) NOT NULL,
  farmer_net_payout   NUMERIC(12, 2) NOT NULL,
  escrow_state        TEXT NOT NULL DEFAULT 'advance_held'
                      CHECK (escrow_state IN ('advance_held', 'final_funded', 'released', 'refunded', 'disputed')),
  farm_gate_otp       TEXT NOT NULL,
  expected_harvest_at DATE NOT NULL,
  released_at         TIMESTAMP,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS escrow_milestones (
  id              TEXT PRIMARY KEY,
  pre_booking_id  TEXT NOT NULL REFERENCES pre_bookings(id) ON DELETE CASCADE,
  milestone_type  TEXT NOT NULL CHECK (milestone_type IN ('advance_20', 'final_80')),
  percentage      NUMERIC(5, 2) NOT NULL CHECK (percentage IN (20.00, 80.00)),
  amount          NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  status          TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'held', 'released', 'refunded')),
  funded_at       TIMESTAMP,
  released_at     TIMESTAMP,
  fee_deducted    NUMERIC(12, 2) NOT NULL DEFAULT 0,
  net_to_farmer   NUMERIC(12, 2) NOT NULL DEFAULT 0,
  UNIQUE (pre_booking_id, milestone_type)
);

CREATE TABLE IF NOT EXISTS growth_updates (
  id                TEXT PRIMARY KEY,
  standing_crop_id  TEXT NOT NULL REFERENCES standing_crops(id) ON DELETE CASCADE,
  farmer_id         TEXT NOT NULL REFERENCES users(id),
  photo_url         TEXT NOT NULL,
  ripeness_pct      INTEGER NOT NULL CHECK (ripeness_pct BETWEEN 0 AND 100),
  health_status     TEXT NOT NULL DEFAULT 'healthy',
  note              TEXT,
  days_to_harvest   INTEGER NOT NULL,
  is_seven_day_check BOOLEAN NOT NULL DEFAULT FALSE,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_standing_crops_harvest ON standing_crops(expected_harvest_date);
CREATE INDEX IF NOT EXISTS idx_pre_bookings_buyer ON pre_bookings(buyer_id);
CREATE INDEX IF NOT EXISTS idx_pre_bookings_farmer ON pre_bookings(farmer_id);
CREATE INDEX IF NOT EXISTS idx_growth_updates_crop ON growth_updates(standing_crop_id);

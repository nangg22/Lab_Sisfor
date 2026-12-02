CREATE TABLE IF NOT EXISTS "facility_units" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "facility_id" uuid NOT NULL REFERENCES "laboratory_facilities"("id") ON DELETE CASCADE,
  "unit_code" varchar(100) NOT NULL,
  "serial_number" varchar(150),
  "status" varchar(20) NOT NULL DEFAULT 'available',
  "condition" varchar(30) NOT NULL DEFAULT 'baik',
  "notes" text,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now(),
  CONSTRAINT "facility_units_facility_unit_code_unique" UNIQUE("facility_id", "unit_code"),
  CONSTRAINT "facility_units_serial_number_unique" UNIQUE("serial_number"),
  CONSTRAINT "facility_units_status_check" CHECK ("status" IN ('available', 'borrowed', 'maintenance', 'retired')),
  CONSTRAINT "facility_units_condition_check" CHECK ("condition" IN ('baik', 'rusak_ringan', 'rusak_berat'))
);

CREATE INDEX IF NOT EXISTS "facility_units_facility_idx" ON "facility_units" ("facility_id");
CREATE INDEX IF NOT EXISTS "facility_units_availability_idx" ON "facility_units" ("facility_id", "status");

CREATE TABLE IF NOT EXISTS "booking_facility_units" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "booking_id" uuid NOT NULL REFERENCES "bookings"("id") ON DELETE CASCADE,
  "facility_unit_id" uuid NOT NULL REFERENCES "facility_units"("id") ON DELETE CASCADE,
  "assigned_at" timestamp NOT NULL DEFAULT now(),
  "returned_at" timestamp,
  "condition_before" varchar(30),
  "condition_after" varchar(30),
  "return_notes" text,
  "verified_by" uuid REFERENCES "users"("id"),
  CONSTRAINT "booking_facility_units_booking_unit_unique" UNIQUE("booking_id", "facility_unit_id"),
  CONSTRAINT "booking_facility_units_condition_before_check" CHECK ("condition_before" IS NULL OR "condition_before" IN ('baik', 'rusak_ringan', 'rusak_berat')),
  CONSTRAINT "booking_facility_units_condition_after_check" CHECK ("condition_after" IS NULL OR "condition_after" IN ('baik', 'rusak_ringan', 'rusak_berat'))
);

CREATE INDEX IF NOT EXISTS "booking_facility_units_booking_idx" ON "booking_facility_units" ("booking_id");
CREATE INDEX IF NOT EXISTS "booking_facility_units_unit_idx" ON "booking_facility_units" ("facility_unit_id");

-- Backfill safely from aggregate stock. Re-running this migration does not
-- duplicate units because the per-facility unit code has a unique constraint.
INSERT INTO "facility_units" ("facility_id", "unit_code", "status", "condition", "notes")
SELECT
  f."id",
  'UNIT-' || lpad(series."number"::text, 3, '0'),
  CASE WHEN lower(f."condition") LIKE '%rusak%' THEN 'maintenance' ELSE 'available' END,
  CASE
    WHEN lower(f."condition") LIKE '%rusak%' THEN 'rusak_berat'
    WHEN lower(f."condition") LIKE '%perlu%' THEN 'rusak_ringan'
    ELSE 'baik'
  END,
  'Unit awal hasil backfill dari stok agregat.'
FROM "laboratory_facilities" f
CROSS JOIN LATERAL generate_series(1, GREATEST(COALESCE(f."quantity", 0), 0)) AS series("number")
ON CONFLICT ("facility_id", "unit_code") DO NOTHING;

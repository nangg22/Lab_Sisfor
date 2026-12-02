-- Allow overlapping EQUIPMENT bookings when they use different stock.
-- ROOM and BLOCKED bookings remain exclusive against every active booking
-- in the same laboratory and time range.

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE INDEX IF NOT EXISTS "laboratory_facilities_laboratory_idx"
ON "laboratory_facilities" ("laboratory_id");

CREATE INDEX IF NOT EXISTS "bookings_lab_date_status_idx"
ON "bookings" ("laboratory_id", "booking_date", "status");

ALTER TABLE "bookings"
DROP CONSTRAINT IF EXISTS "bookings_no_approved_time_overlap";

ALTER TABLE "bookings"
ADD CONSTRAINT "bookings_no_room_time_overlap"
EXCLUDE USING gist (
  "laboratory_id" WITH =,
  tsrange(
    ("booking_date" + "start_time"),
    ("booking_date" + "end_time"),
    '[)'
  ) WITH &&
)
WHERE (
  "status" IN ('APPROVED', 'BLOCKED')
  AND (
    "status" = 'BLOCKED'
    OR "booking_type" = 'ROOM'
  )
);

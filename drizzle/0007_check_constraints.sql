-- Add CHECK constraints for enum-like varchar columns
-- Ensures data integrity at database level

-- users.verificationStatus
ALTER TABLE "users"
ADD CONSTRAINT "users_verification_status_check"
CHECK ("verification_status" IN ('PENDING', 'ACTIVE', 'REJECTED', 'DELETED'));

-- users.role
ALTER TABLE "users"
ADD CONSTRAINT "users_role_check"
CHECK ("role" IN ('mahasiswa', 'dosen', 'aslab', 'kaprodi', 'pembina_lab', 'admin'));

-- bookings.status
ALTER TABLE "bookings"
ADD CONSTRAINT "bookings_status_check"
CHECK ("status" IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'IN_USE', 'COMPLETED', 'BLOCKED'));

-- bookings.bookingType
ALTER TABLE "bookings"
ADD CONSTRAINT "bookings_booking_type_check"
CHECK ("booking_type" IN ('ROOM', 'EQUIPMENT'));

-- facilityUnits.status
ALTER TABLE "facility_units"
ADD CONSTRAINT "facility_units_status_check"
CHECK ("status" IN ('available', 'borrowed', 'maintenance', 'retired'));

-- facilityUnits.condition
ALTER TABLE "facility_units"
ADD CONSTRAINT "facility_units_condition_check"
CHECK ("condition" IN ('baik', 'rusak_ringan', 'rusak_berat'));

-- notifications.type
ALTER TABLE "notifications"
ADD CONSTRAINT "notifications_type_check"
CHECK ("type" IN ('NEW_BOOKING', 'ACCOUNT_APPROVED', 'ACCOUNT_REJECTED', 'APPROVED', 'REJECTED', 'INFO', 'NEW_USER'));

-- booking_status_history.newStatus
ALTER TABLE "booking_status_history"
ADD CONSTRAINT "booking_status_history_new_status_check"
CHECK ("new_status" IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'IN_USE', 'COMPLETED', 'BLOCKED'));

-- booking_status_history.oldStatus
ALTER TABLE "booking_status_history"
ADD CONSTRAINT "booking_status_history_old_status_check"
CHECK ("old_status" IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'IN_USE', 'COMPLETED', 'BLOCKED') OR "old_status" IS NULL);

-- booking_approval_actions.decision
ALTER TABLE "booking_approval_actions"
ADD CONSTRAINT "booking_approval_actions_decision_check"
CHECK ("decision" IN ('APPROVED', 'REJECTED'));

-- audit_logs.action (common actions)
ALTER TABLE "audit_logs"
ADD CONSTRAINT "audit_logs_action_check"
CHECK ("action" IN (
  'BOOKING_CREATED', 'BOOKING_CANCELLED', 'BOOKING_CANCELLATION_STALE',
  'BOOKING_APPROVED', 'BOOKING_REJECTED', 'BOOKING_UPDATED',
  'BOOKING_APPROVAL_CONFLICT', 'BOOKING_DECISION_STALE',
  'BOOKING_UNITS_RETURNED',
  'USER_APPROVED', 'USER_REJECTED', 'USER_PROFILE_UPDATED',
  'USER_ROLE_CHANGED', 'USER_STATUS_CHANGED', 'USER_DELETED',
  'LAB_CREATED', 'LAB_UPDATED', 'LAB_DELETED', 'LAB_BLOCKED', 'LAB_UNBLOCKED',
  'FACILITY_CREATED', 'FACILITY_UPDATED', 'FACILITY_DELETED',
  'UNIT_CREATED', 'UNIT_UPDATED'
));
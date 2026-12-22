-- Audit log hardening: hash chaining for tamper detection
-- Adds a hash chain to audit_logs for integrity verification

-- Add columns for hash chain
ALTER TABLE "audit_logs"
ADD COLUMN IF NOT EXISTS "prev_hash" varchar(64),
ADD COLUMN IF NOT EXISTS "current_hash" varchar(64);

-- Create index for chain verification
CREATE INDEX IF NOT EXISTS "audit_logs_chain_idx" ON "audit_logs" ("current_hash");

-- Function to compute hash for a row
CREATE OR REPLACE FUNCTION compute_audit_hash(
  p_id uuid,
  p_prev_hash varchar,
  p_actor_user_id varchar,
  p_action varchar,
  p_target_type varchar,
  p_target_id varchar,
  p_reason varchar,
  p_metadata jsonb,
  p_created_at timestamptz
) RETURNS varchar LANGUAGE plpgsql IMMUTABLE AS $$
BEGIN
  RETURN encode(
    sha256(
      concat(
        coalesce(p_prev_hash, ''),
        p_id::text,
        p_actor_user_id,
        p_action,
        p_target_type,
        coalesce(p_target_id, ''),
        coalesce(p_reason, ''),
        coalesce(p_metadata::text, ''),
        p_created_at::text
      )::bytea
    ),
    'hex'
  );
END;
$$;

-- Trigger to maintain hash chain on insert
CREATE OR REPLACE FUNCTION maintain_audit_chain() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_prev_hash varchar;
BEGIN
  -- Get the hash of the most recent audit log entry
  SELECT "current_hash" INTO v_prev_hash
  FROM "audit_logs"
  ORDER BY "created_at" DESC
  LIMIT 1;

  -- Compute hash for new row
  NEW."prev_hash" := v_prev_hash;
  NEW."current_hash" := compute_audit_hash(
    NEW.id,
    v_prev_hash,
    NEW."actor_user_id",
    NEW.action,
    NEW.target_type,
    NEW.target_id,
    NEW.reason,
    NEW.metadata,
    NEW.created_at
  );

  RETURN NEW;
END;
$$;

-- Drop existing trigger if exists
DROP TRIGGER IF EXISTS "audit_logs_chain_trigger" ON "audit_logs";

-- Create trigger
CREATE TRIGGER "audit_logs_chain_trigger"
BEFORE INSERT ON "audit_logs"
FOR EACH ROW EXECUTE FUNCTION maintain_audit_chain();

-- Function to verify audit chain integrity
CREATE OR REPLACE FUNCTION verify_audit_chain() RETURNS TABLE(
  id uuid,
  expected_hash varchar,
  actual_hash varchar,
  prev_hash varchar,
  computed_prev_hash varchar,
  mismatch boolean
) LANGUAGE plpgsql AS $$
DECLARE
  v_row record;
  v_prev_hash varchar := '';
  v_computed_hash varchar;
BEGIN
  FOR v_row IN
    SELECT * FROM "audit_logs" ORDER BY "created_at" ASC
  LOOP
    v_computed_hash := compute_audit_hash(
      v_row.id,
      v_prev_hash,
      v_row.actor_user_id,
      v_row.action,
      v_row.target_type,
      v_row.target_id,
      v_row.reason,
      v_row.metadata,
      v_row.created_at
    );

    IF v_computed_hash != v_row.current_hash OR v_row.prev_hash != v_prev_hash THEN
      RETURN QUERY SELECT
        v_row.id,
        v_computed_hash as expected_hash,
        v_row.current_hash as actual_hash,
        v_row.prev_hash,
        v_prev_hash as computed_prev_hash,
        true as mismatch;
    ELSE
      RETURN QUERY SELECT
        v_row.id,
        v_computed_hash as expected_hash,
        v_row.current_hash as actual_hash,
        v_row.prev_hash,
        v_prev_hash as computed_prev_hash,
        false as mismatch;
    END IF;

    v_prev_hash := v_row.current_hash;
  END LOOP;

  RETURN;
END;
$$;

-- Backfill hashes for existing rows (run once after migration)
-- This will be executed after the migration is applied
-- Atomic facility unit allocation using FOR UPDATE SKIP LOCKED
-- This function atomically allocates physical units for a booking, preventing
-- race conditions where concurrent approvals over-allocate the same units.

CREATE OR REPLACE FUNCTION allocate_facility_units_atomic(
  p_booking_id uuid,
  p_requested_items jsonb,
  p_selected_unit_ids uuid[] DEFAULT '{}'
) RETURNS TABLE(
  facility_id uuid,
  facility_name text,
  requested int,
  allocated int,
  unit_ids uuid[],
  unit_codes text[],
  conditions text[]
) LANGUAGE plpgsql AS $$
DECLARE
  v_item jsonb;
  v_facility_id uuid;
  v_quantity int;
  v_available_units uuid[];
  v_unit_codes text[];
  v_conditions text[];
  v_allocated_count int := 0;
  v_reserved_unit_ids uuid[];
BEGIN
  -- Build array of already-reserved unit IDs from overlapping approved bookings
  SELECT array_agg(bfu.facility_unit_id)
  INTO v_reserved_unit_ids
  FROM booking_facility_units bfu
  JOIN bookings b ON bfu.booking_id = b.id
  WHERE bfu.returned_at IS NULL
    AND b.id != p_booking_id
    AND b.laboratory_id = (SELECT laboratory_id FROM bookings WHERE id = p_booking_id)
    AND b.booking_date = (SELECT booking_date FROM bookings WHERE id = p_booking_id)
    AND b.status IN ('APPROVED', 'IN_USE')
    AND b.start_time < (SELECT end_time FROM bookings WHERE id = p_booking_id)
    AND b.end_time > (SELECT start_time FROM bookings WHERE id = p_booking_id);

  -- Loop through each requested item
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_requested_items)
  LOOP
    v_facility_id := (v_item->>'facilityId')::uuid;
    v_quantity := GREATEST(1, COALESCE((v_item->>'quantity')::int, 1));

    IF v_facility_id IS NULL OR v_facility_id = '00000000-0000-0000-0000-000000000000'::uuid THEN
      CONTINUE; -- Skip items without facilityId (manual entries)
    END IF;

    -- Atomically select and lock available units for this facility
    -- SKIP LOCKED ensures we don't wait for or conflict with other transactions
    SELECT array_agg(fu.id), array_agg(fu.unit_code), array_agg(fu.condition)
    INTO v_available_units, v_unit_codes, v_conditions
    FROM facility_units fu
    JOIN laboratory_facilities lf ON fu.facility_id = lf.id
    WHERE fu.facility_id = v_facility_id
      AND fu.status NOT IN ('maintenance', 'retired')
      AND fu.id != ALL(v_reserved_unit_ids)
      AND fu.id != ALL(p_selected_unit_ids)
    FOR UPDATE SKIP LOCKED
    LIMIT v_quantity;

    IF v_available_units IS NULL OR array_length(v_available_units, 1) < v_quantity THEN
      -- Check if caller provided specific unit IDs
      IF array_length(p_selected_unit_ids, 1) > 0 THEN
        -- Try to use caller's selected units
        SELECT array_agg(fu.id), array_agg(fu.unit_code), array_agg(fu.condition)
        INTO v_available_units, v_unit_codes, v_conditions
        FROM facility_units fu
        WHERE fu.id = ANY(p_selected_unit_ids)
          AND fu.facility_id = v_facility_id
          AND fu.status NOT IN ('maintenance', 'retired')
          AND fu.id != ALL(v_reserved_unit_ids)
        FOR UPDATE SKIP LOCKED;
      END IF;

      IF v_available_units IS NULL OR array_length(v_available_units, 1) < v_quantity THEN
        -- Not enough units available
        RETURN QUERY SELECT
          v_facility_id,
          lf.facility_name,
          v_quantity,
          COALESCE(array_length(v_available_units, 1), 0),
          '{}'::uuid[],
          '{}'::text[],
          '{}'::text[]
        FROM laboratory_facilities lf
        WHERE lf.id = v_facility_id;
        CONTINUE;
      END IF;
    END IF;

    v_allocated_count := array_length(v_available_units, 1);

    -- Insert allocation records
    INSERT INTO booking_facility_units (booking_id, facility_unit_id, condition_before)
    SELECT p_booking_id, unnest(v_available_units), unnest(v_conditions);

    -- Update unit status to borrowed
    UPDATE facility_units
    SET status = 'borrowed', updated_at = NOW()
    WHERE id = ANY(v_available_units);

    -- Return allocation details
    RETURN QUERY SELECT
      v_facility_id,
      lf.facility_name,
      v_quantity,
      v_allocated_count,
      v_available_units,
      v_unit_codes,
      v_conditions
    FROM laboratory_facilities lf
    WHERE lf.id = v_facility_id;
  END LOOP;

  RETURN;
END;
$$;

-- Index to support the reservation query
CREATE INDEX IF NOT EXISTS booking_facility_units_booking_returned_idx
ON booking_facility_units (booking_id, returned_at)
WHERE returned_at IS NULL;
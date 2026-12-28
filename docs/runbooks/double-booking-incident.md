# Runbook: Double-Booking / Oversell Incident

## 1. Symptom
- Alert fires on `oversold > 0`, or customer support reports two confirmed bookings for the same last room (`room_inventory.available_rooms < 0` or `booked_rooms > total_rooms`).
- Or `loadtest/k6/last-room-race.js` fails with `last_room_winners > 1`.

## 2. First Diagnostic
Determine whether the root cause is:
1. Missing/disabled DB constraint (`CHECK (available_rooms >= 0)` or `UNIQUE` idempotency key).
2. Application-layer read-modify-write race (no `SELECT ... FOR UPDATE` or atomic conditional `UPDATE ... WHERE available_rooms >= ?`).
3. Bad migration or manual SQL hotfix that bypassed transactional locking.

## 3. Diagnostic Commands & Queries
```sql
-- 1. Verify inventory invariants and constraints
SELECT conname, contype, pg_get_constraintdef(oid)
FROM pg_constraint
WHERE conrelid = 'room_inventory'::regclass;

-- 2. Find any oversold room_inventory rows
SELECT room_type_id, stay_date, total_rooms, booked_rooms, held_rooms,
       (total_rooms - booked_rooms - held_rooms) AS remaining
FROM room_inventory
WHERE (booked_rooms + held_rooms) > total_rooms
   OR booked_rooms < 0
   OR held_rooms < 0;

-- 3. Audit affected confirmed bookings on the impacted room_type_id & date
SELECT id, booking_reference, status, room_type_id, check_in, check_out,
       idempotency_key, created_at
FROM bookings
WHERE room_type_id = '<affected-room-type-id>'
  AND status IN ('CONFIRMED', 'HELD')
ORDER BY created_at ASC;
```

## 4. Immediate Mitigation & Customer Reconciliation
1. **Stop the bleeding**: If a recent deploy introduced a non-atomic inventory update, **roll back** the backend deployment immediately.
2. **Freeze affected inventory**: Mark `room_inventory` for the oversold `(room_type_id, stay_date)` as closed (`stop_sell = true` or `total_rooms = booked_rooms` after audit) until reconciled.
3. **Reconcile affected guests**:
   - Keep the earliest confirmed booking (`ORDER BY created_at ASC`) intact.
   - For the displaced booking(s): contact hotel partner for upgrade/walk-in relocation, or issue full refund + compensation credit via the reconciliation endpoint (`PAYMENT_RECONCILIATION_REFUNDED` event will notify the guest cleanly).

## 5. Permanent Fix
- Enforce `CHECK (booked_rooms + held_rooms <= total_rooms)` at the PostgreSQL schema level so overselling is physically impossible even under application bugs.
- Ensure hold creation uses atomic conditional update (`UPDATE room_inventory SET held_rooms = held_rooms + :qty WHERE room_type_id = :id AND stay_date = :d AND (total_rooms - booked_rooms - held_rooms) >= :qty`) or pessimistic row lock (`FOR UPDATE`) in sorted `(room_type_id, stay_date)` order to prevent deadlocks.
- Re-run `k6 run loadtest/k6/last-room-race.js` against staging to verify `oversold == 0`.

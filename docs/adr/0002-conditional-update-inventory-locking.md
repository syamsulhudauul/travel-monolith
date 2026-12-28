# ADR 0002: Conditional Update & Pessimistic Inventory Locking

- **Status**: Accepted
- **Date**: 2026-12-28

## Context
Under high concurrency (e.g., last room in a popular Tokyo hotel during peak season), naive read-check-write inventory updates cause lost updates and overselling (`available_rooms < 0`).

## Decision
1. Default strategy (`CONDITIONAL`): Execute an atomic SQL `UPDATE room_inventory SET available_rooms = available_rooms - :rooms, held_rooms = held_rooms + :rooms, version = version + 1 WHERE room_type_id = :roomTypeId AND stay_date = :stayDate AND available_rooms >= :rooms`. If updated row count != 1, roll back and return `409 Conflict` (`SOLD_OUT`).
2. Optional strategy (`PESSIMISTIC`): `SELECT ... FOR UPDATE` on `room_inventory` rows acquired strictly in **ascending `stay_date` order** (`Stay.datesInOrder()`) to eliminate multi-night deadlocks.
3. Database `CHECK (available_rooms >= 0)` acts as a final safety net.

## Consequences
- **Positive**: Zero overselling under concurrent load; deadlock-free multi-night holds; `ops/simulate-last-room-race` can benchmark both strategies side by side.
- **Negative**: Multi-night holds must lock all nights in `Stay.datesInOrder()`, which is slightly more verbose than single-row updates.

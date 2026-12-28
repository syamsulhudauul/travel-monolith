# GitHub Copilot Instructions — TabiTravel

Always follow `AGENTS.md` and `docs/harness/CONVENTIONS.md`.

Core invariants:
- Java 25 only (`record`s, sealed types, explicit constructors). **Never** use Lombok.
- `spring.jpa.open-in-view=false`. Avoid N+1 queries; use `Stay.datesInOrder()` for deadlock-free locking.
- Never represent money with `float` or `double`; use `com.tabitravel.common.money.Money` and `MoneyDto` (`amount` as decimal string).
- Never hold DB transactions open across payment HTTP calls.
- Persist `outbox_events` in the same transaction as `bookings` mutations.
- Keep Flyway SQL compatible with both PostgreSQL 16 and H2 `MODE=PostgreSQL`.

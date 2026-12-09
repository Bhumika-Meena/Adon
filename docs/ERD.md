# Entity Relationship Diagram (ERD)

> Status: Conceptual Blueprint (Phase 0). Prisma domain models and initial migration will be authored and reviewed in Phase 1 before running against Neon PostgreSQL.

## Planned Entities (§7.1)
- `Organization` (1) ───< (N) `Event`
- `Event` (1) ─── (1) `LandingPage` ───< (N) `PageSection`
- `Event` (1) ───< (N) `RegistrationField`
- `Event` (1) ───< (N) `TicketCategory`
- `Event` (1) ───< (N) `Registration` >─── (1) `TicketCategory`
- `Registration` (1) ───< (N) `RegistrationAnswer` >─── (1) `RegistrationField`
- `PlatformAdmin` (1) ───< (N) `AdminAuditLog`

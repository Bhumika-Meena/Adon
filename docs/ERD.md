# Entity Relationship Diagram (ERD)

> Status: Implemented & Migrated (`prisma/migrations/20261209150916_init`).

## Entity Relationship Diagram

```mermaid
erDiagram
    Organization ||--o{ Event : owns
    PlatformAdmin ||--o{ AdminAuditLog : records
    Event ||--o| LandingPage : has
    LandingPage ||--o{ PageSection : contains
    Event ||--o{ RegistrationField : defines
    Event ||--o{ TicketCategory : offers
    Event ||--o{ Registration : collects
    TicketCategory ||--o{ Registration : categorizes
    Registration ||--o{ RegistrationAnswer : includes
    RegistrationField ||--o{ RegistrationAnswer : references
```

## Core Entities & Constraints

1. **Organization**
   - `id` (UUID PK), `name`, `email` (unique normalized), `phone`, `passwordHash`, `description?`, `logoUrl?`, `logoPublicId?`, `status` (`ACTIVE` | `INACTIVE`), `createdAt`, `updatedAt`.
2. **PlatformAdmin**
   - `id` (UUID PK), `email` (unique normalized), `passwordHash`, `name`, `isActive`, `createdAt`, `updatedAt`.
3. **Event**
   - `id` (UUID PK), `organizationId` (FK -> `Organization`, `ON DELETE RESTRICT`), `title`, `slug` (unique), `description`, `category`, `mode` (`ONLINE` | `OFFLINE` | `HYBRID`), `venue?`, `startAt`, `endAt`, `timezone`, `organizerName`, `contactEmail`, `contactPhone?`, `bannerUrl?`, `bannerPublicId?`, `logoUrl?`, `logoPublicId?`, `maxRegistrations?`, `status` (`DRAFT` | `PUBLISHED` | `CANCELLED` | `ARCHIVED`), `registrationStatus` (`OPEN` | `CLOSED`), `takenDownAt?`, `takenDownReason?`, `deletedAt?`, `createdAt`, `updatedAt`.
   - `CHECK`: `endAt > startAt`, `maxRegistrations IS NULL OR maxRegistrations >= 0`.
4. **LandingPage**
   - `id` (UUID PK), `eventId` (unique FK -> `Event`, `ON DELETE CASCADE`), `templateKey`, `themeJson` (JSONB), `createdAt`, `updatedAt`.
5. **PageSection**
   - `id` (UUID PK), `landingPageId` (FK -> `LandingPage`, `ON DELETE CASCADE`), `type` (`HERO` | `ABOUT` | `SCHEDULE` | `SPEAKERS` | `SPONSORS` | `VENUE` | `FAQ` | `CONTACT`), `position` (`>= 0`), `contentJson` (JSONB), `isVisible`, `createdAt`, `updatedAt`.
6. **RegistrationField**
   - `id` (UUID PK), `eventId` (FK -> `Event`, `ON DELETE CASCADE`), `key`, `label`, `type` (`SHORT_TEXT` | `LONG_TEXT` | `EMAIL` | `PHONE` | `NUMBER` | `DROPDOWN` | `RADIO` | `CHECKBOX` | `DATE`), `required`, `position` (`>= 0`), `optionsJson?` (JSONB), `isActive`, `createdAt`, `updatedAt`.
   - Unique: `(eventId, key)`.
7. **TicketCategory**
   - `id` (UUID PK), `eventId` (FK -> `Event`, `ON DELETE CASCADE`), `name`, `description?`, `capacity`, `registeredCount`, `registrationStartAt?`, `registrationEndAt?`, `isActive`, `createdAt`, `updatedAt`.
   - Unique: `(eventId, name)`.
   - `CHECK`: `capacity >= 0`, `registeredCount >= 0 AND registeredCount <= capacity`, `registrationEndAt > registrationStartAt` when both are set.
8. **Registration**
   - `id` (UUID PK), `eventId` (FK -> `Event`, `ON DELETE RESTRICT`), `ticketCategoryId` (FK -> `TicketCategory`, `ON DELETE RESTRICT`), `registrationCode` (unique), `participantName`, `participantEmail`, `participantPhone?`, `status` (`CONFIRMED` | `CANCELLED`), `emailDeliveryStatus` (`PENDING` | `SENT` | `FAILED`), `emailError?`, `createdAt`, `updatedAt`.
9. **RegistrationAnswer**
   - `id` (UUID PK), `registrationId` (FK -> `Registration`, `ON DELETE CASCADE`), `registrationFieldId` (FK -> `RegistrationField`, `ON DELETE RESTRICT`), `valueJson` (JSONB), `createdAt`.
   - Unique: `(registrationId, registrationFieldId)`.
10. **AdminAuditLog**
    - `id` (UUID PK), `adminId` (FK -> `PlatformAdmin`, `ON DELETE RESTRICT`), `action` (`ACTIVATE_ORGANIZATION` | `DEACTIVATE_ORGANIZATION` | `TAKEDOWN_EVENT` | `RESTORE_EVENT`), `targetType` (`ORGANIZATION` | `EVENT`), `targetId` (UUID), `reason?`, `createdAt`.

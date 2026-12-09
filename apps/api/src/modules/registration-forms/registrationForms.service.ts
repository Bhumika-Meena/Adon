import { Prisma } from '@prisma/client';
import { AppError } from '../../middleware/errorHandler';
import { requirePrismaClient } from '../../utils/prisma';
import { requireOwnedEvent } from '../events/events.service';
import {
  CHOICE_FIELD_TYPES,
  type SaveRegistrationFormInput,
} from './registrationForms.schema';

function mapDbField(field: {
  id: string;
  key: string;
  label: string;
  type: string;
  required: boolean;
  position: number;
  optionsJson: Prisma.JsonValue | null;
  isActive: boolean;
}) {
  return {
    id: field.id,
    key: field.key,
    label: field.label,
    type: field.type,
    required: field.required,
    position: field.position,
    options: Array.isArray(field.optionsJson) ? (field.optionsJson as string[]) : [],
    isActive: field.isActive,
  };
}

export async function getEventRegistrationForm(organizationId: string, eventId: string) {
  const prisma = requirePrismaClient();
  const event = await requireOwnedEvent(organizationId, eventId);

  const fields = await prisma.registrationField.findMany({
    where: { eventId: event.id, isActive: true },
    orderBy: { position: 'asc' },
  });

  return fields.map(mapDbField);
}

export async function saveEventRegistrationForm(
  organizationId: string,
  eventId: string,
  input: SaveRegistrationFormInput
) {
  const prisma = requirePrismaClient();
  const event = await requireOwnedEvent(organizationId, eventId);

  const normalizedFields = [...input.fields]
    .sort((a, b) => a.position - b.position)
    .map((field, index) => ({
      ...field,
      position: index,
      optionsJson: CHOICE_FIELD_TYPES.has(field.type)
        ? (field.options as Prisma.InputJsonValue)
        : null,
    }));

  const incomingKeys = new Set(normalizedFields.map((f) => f.key));

  const saved = await prisma.$transaction(async (tx) => {
    const existingFields = await tx.registrationField.findMany({
      where: { eventId: event.id },
      include: { _count: { select: { answers: true } } },
    });

    const existingByKey = new Map(existingFields.map((f) => [f.key, f]));

    for (const existing of existingFields) {
      if (!incomingKeys.has(existing.key)) {
        if (existing._count.answers > 0) {
          await tx.registrationField.update({
            where: { id: existing.id },
            data: { isActive: false },
          });
        } else {
          await tx.registrationField.delete({
            where: { id: existing.id },
          });
        }
      }
    }

    for (const field of normalizedFields) {
      const existing = existingByKey.get(field.key);
      if (existing && existing._count.answers > 0 && existing.type !== field.type) {
        throw new AppError(
          409,
          'FIELD_TYPE_LOCKED',
          `Field "${field.key}" already has submitted answers and cannot change type.`
        );
      }

      await tx.registrationField.upsert({
        where: {
          eventId_key: {
            eventId: event.id,
            key: field.key,
          },
        },
        create: {
          eventId: event.id,
          key: field.key,
          label: field.label,
          type: field.type,
          required: field.required,
          position: field.position,
          optionsJson: field.optionsJson ?? undefined,
          isActive: true,
        },
        update: {
          label: field.label,
          type: field.type,
          required: field.required,
          position: field.position,
          optionsJson: field.optionsJson ?? Prisma.DbNull,
          isActive: true,
        },
      });
    }

    return tx.registrationField.findMany({
      where: { eventId: event.id, isActive: true },
      orderBy: { position: 'asc' },
    });
  });

  return saved.map(mapDbField);
}

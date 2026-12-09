import {
  deleteImageAsset,
  uploadImageBuffer,
} from '../../integrations/cloudinary/cloudinary.service';
import { AppError } from '../../middleware/errorHandler';
import { validateImageUpload } from '../../utils/imageValidation';
import { requirePrismaClient } from '../../utils/prisma';
import { requireOwnedEvent } from '../events/events.service';
import type { EventAssetType } from './uploads.schema';

export async function uploadEventAsset(
  organizationId: string,
  eventId: string,
  assetType: EventAssetType,
  file: Express.Multer.File | undefined
) {
  const existingEvent = await requireOwnedEvent(organizationId, eventId);

  if (!file) {
    throw new AppError(400, 'VALIDATION_ERROR', 'An image file field named "file" is required.');
  }

  validateImageUpload({
    mimetype: file.mimetype,
    size: file.size,
    buffer: file.buffer,
  });

  const folder = `event-platform/${organizationId}/${eventId}/${assetType}`;
  const uploaded = await uploadImageBuffer(file.buffer, folder);

  const previousPublicId =
    assetType === 'banner' ? existingEvent.bannerPublicId : existingEvent.logoPublicId;

  const prisma = requirePrismaClient();
  const updatedEvent = await prisma.event.update({
    where: { id: existingEvent.id },
    data:
      assetType === 'banner'
        ? { bannerUrl: uploaded.secureUrl, bannerPublicId: uploaded.publicId }
        : { logoUrl: uploaded.secureUrl, logoPublicId: uploaded.publicId },
    select: {
      id: true,
      bannerUrl: true,
      bannerPublicId: true,
      logoUrl: true,
      logoPublicId: true,
      updatedAt: true,
    },
  });

  if (previousPublicId && previousPublicId !== uploaded.publicId) {
    await deleteImageAsset(previousPublicId);
  }

  return updatedEvent;
}

export async function removeEventAsset(
  organizationId: string,
  eventId: string,
  assetType: EventAssetType
) {
  const existingEvent = await requireOwnedEvent(organizationId, eventId);
  const previousPublicId =
    assetType === 'banner' ? existingEvent.bannerPublicId : existingEvent.logoPublicId;

  const prisma = requirePrismaClient();
  const updatedEvent = await prisma.event.update({
    where: { id: existingEvent.id },
    data:
      assetType === 'banner'
        ? { bannerUrl: null, bannerPublicId: null }
        : { logoUrl: null, logoPublicId: null },
    select: {
      id: true,
      bannerUrl: true,
      bannerPublicId: true,
      logoUrl: true,
      logoPublicId: true,
      updatedAt: true,
    },
  });

  if (previousPublicId) {
    await deleteImageAsset(previousPublicId);
  }

  return updatedEvent;
}

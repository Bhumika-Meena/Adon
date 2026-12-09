import type { NextFunction, Request, Response } from 'express';
import type { EventAssetType } from './uploads.schema';
import { removeEventAsset, uploadEventAsset } from './uploads.service';

export async function handleUploadEventAsset(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const asset = await uploadEventAsset(
      req.organization!.organizationId,
      req.params.eventId!,
      req.params.assetType as EventAssetType,
      req.file
    );
    res.status(200).json({ success: true, data: { event: asset } });
  } catch (error) {
    next(error);
  }
}

export async function handleDeleteEventAsset(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const asset = await removeEventAsset(
      req.organization!.organizationId,
      req.params.eventId!,
      req.params.assetType as EventAssetType
    );
    res.status(200).json({ success: true, data: { event: asset } });
  } catch (error) {
    next(error);
  }
}

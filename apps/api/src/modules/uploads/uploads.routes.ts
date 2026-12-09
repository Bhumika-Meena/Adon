import { Router } from 'express';
import multer from 'multer';
import { validateParams } from '../../middleware/validate';
import { MAX_IMAGE_SIZE_BYTES } from '../../utils/imageValidation';
import { handleDeleteEventAsset, handleUploadEventAsset } from './uploads.controller';
import { eventAssetParamsSchema } from './uploads.schema';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
    files: 1,
  },
});

export function createEventAssetsRouter(): Router {
  const router = Router({ mergeParams: true });

  router.post(
    '/:assetType',
    validateParams(eventAssetParamsSchema),
    upload.single('file'),
    handleUploadEventAsset
  );
  router.delete('/:assetType', validateParams(eventAssetParamsSchema), handleDeleteEventAsset);

  return router;
}

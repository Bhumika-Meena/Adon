import { v2 as cloudinary } from 'cloudinary';
import { env } from '../../config/env';
import { AppError } from '../../middleware/errorHandler';

export interface UploadedAsset {
  secureUrl: string;
  publicId: string;
}

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET
  );
}

function configureCloudinary(): void {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

export async function uploadImageBuffer(
  buffer: Buffer,
  folder: string
): Promise<UploadedAsset> {
  if (!isCloudinaryConfigured()) {
    throw new AppError(
      503,
      'CLOUDINARY_UNCONFIGURED',
      'Cloudinary image storage is not configured on the server.'
    );
  }

  configureCloudinary();

  return new Promise<UploadedAsset>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        transformation: [{ quality: 'auto', fetch_format: 'auto' }],
      },
      (error, result) => {
        if (error || !result?.secure_url || !result.public_id) {
          reject(
            new AppError(
              502,
              'CLOUDINARY_UPLOAD_FAILED',
              'Unable to upload image to media storage.'
            )
          );
          return;
        }
        resolve({
          secureUrl: result.secure_url,
          publicId: result.public_id,
        });
      }
    );

    stream.end(buffer);
  });
}

export async function deleteImageAsset(publicId: string): Promise<void> {
  if (!publicId || !isCloudinaryConfigured()) {
    return;
  }

  configureCloudinary();
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
  } catch {
    // Non-fatal cleanup error; do not leak Cloudinary credentials or block replacement.
    console.warn(`Cloudinary cleanup failed for asset ${publicId}`);
  }
}

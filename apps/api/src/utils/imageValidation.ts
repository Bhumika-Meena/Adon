import { AppError } from '../middleware/errorHandler';

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export type ValidatedImageFormat = 'jpeg' | 'png' | 'webp';

export function detectImageSignature(buffer: Buffer): ValidatedImageFormat | null {
  if (buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }

  // WEBP: "RIFF".... "WEBP"
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }

  return null;
}

const mimeToFormat: Record<string, ValidatedImageFormat> = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export function validateImageUpload(file: {
  mimetype: string;
  size: number;
  buffer: Buffer;
}): ValidatedImageFormat {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
    throw new AppError(
      400,
      'INVALID_FILE_TYPE',
      'Only JPEG, PNG, and WebP images are allowed.'
    );
  }

  if (file.size <= 0 || file.buffer.length === 0) {
    throw new AppError(400, 'INVALID_FILE_TYPE', 'Uploaded image file is empty.');
  }

  if (file.size > MAX_IMAGE_SIZE_BYTES || file.buffer.length > MAX_IMAGE_SIZE_BYTES) {
    throw new AppError(
      413,
      'FILE_TOO_LARGE',
      'Image exceeds the maximum allowed size of 5 MB.'
    );
  }

  const detected = detectImageSignature(file.buffer);
  const declared = mimeToFormat[file.mimetype];

  if (!detected || detected !== declared) {
    throw new AppError(
      400,
      'INVALID_FILE_TYPE',
      'File signature does not match an allowed JPEG, PNG, or WebP image.'
    );
  }

  return detected;
}

import { describe, expect, it } from 'vitest';
import {
  detectImageSignature,
  MAX_IMAGE_SIZE_BYTES,
  validateImageUpload,
} from '../src/utils/imageValidation';

const PNG_SAMPLE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const JPEG_SAMPLE = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);
const WEBP_SAMPLE = Buffer.from('RIFF\x24\x00\x00\x00WEBP', 'latin1');

describe('Phase 2 Image Upload Validation Unit Tests', () => {
  it('detects valid JPEG, PNG, and WebP signatures', () => {
    expect(detectImageSignature(PNG_SAMPLE)).toBe('png');
    expect(detectImageSignature(JPEG_SAMPLE)).toBe('jpeg');
    expect(detectImageSignature(WEBP_SAMPLE)).toBe('webp');
    expect(detectImageSignature(Buffer.from('<html>not an image</html>'))).toBeNull();
  });

  it('rejects disallowed MIME types, spoofed headers, empty files, and oversized buffers', () => {
    expect(() =>
      validateImageUpload({ mimetype: 'image/svg+xml', size: 20, buffer: PNG_SAMPLE })
    ).toThrow(/Only JPEG, PNG, and WebP/);

    expect(() =>
      validateImageUpload({
        mimetype: 'image/png',
        size: 20,
        buffer: Buffer.from('plain text masquerading as png'),
      })
    ).toThrow(/File signature/);

    expect(() =>
      validateImageUpload({ mimetype: 'image/png', size: 0, buffer: Buffer.alloc(0) })
    ).toThrow(/empty/);

    expect(() =>
      validateImageUpload({
        mimetype: 'image/png',
        size: MAX_IMAGE_SIZE_BYTES + 1,
        buffer: PNG_SAMPLE,
      })
    ).toThrow(/maximum allowed size/);
  });
});

import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import * as cloudinaryService from '../src/integrations/cloudinary/cloudinary.service';
import { MAX_IMAGE_SIZE_BYTES } from '../src/utils/imageValidation';
import { disconnectPrisma, requirePrismaClient } from '../src/utils/prisma';

const app = createApp();
const prisma = requirePrismaClient();
const WEB_ORIGIN = env.WEB_ORIGIN;
const suffix = randomUUID().slice(0, 8);

const orgAEmail = `phase2.upload.a.${suffix}@example.com`;
const orgBEmail = `phase2.upload.b.${suffix}@example.com`;
const password = 'StrongPassword#123';

const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

function extractCookie(setCookie: string[] | string | undefined): string {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  return (list.find((c) => c.startsWith(`${env.COOKIE_NAME}=`)) ?? '').split(';')[0] ?? '';
}

describe('Phase 2 Event Asset Upload Integration Tests', () => {
  let orgACookie = '';
  let orgBCookie = '';
  let orgAId = '';
  let orgBId = '';
  let eventAId = '';
  let eventBId = '';

  beforeAll(async () => {
    const resA = await request(app)
      .post('/api/v1/auth/organization/register')
      .set('Origin', WEB_ORIGIN)
      .send({ name: 'Upload Org A', email: orgAEmail, phone: '+1 555-333-0001', password });
    orgAId = resA.body.data.organization.id;
    orgACookie = extractCookie(resA.headers['set-cookie']);

    const resB = await request(app)
      .post('/api/v1/auth/organization/register')
      .set('Origin', WEB_ORIGIN)
      .send({ name: 'Upload Org B', email: orgBEmail, phone: '+1 555-333-0002', password });
    orgBId = resB.body.data.organization.id;
    orgBCookie = extractCookie(resB.headers['set-cookie']);

    const startAt = new Date(Date.now() + 86400000).toISOString();
    const endAt = new Date(Date.now() + 2 * 86400000).toISOString();

    const evA = await request(app)
      .post('/api/v1/events')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .send({
        title: `Upload Event A ${suffix}`,
        description: 'Event A description for upload testing.',
        category: 'Tech',
        mode: 'ONLINE',
        startAt,
        endAt,
        timezone: 'UTC',
        organizerName: 'Upload Org A',
        contactEmail: orgAEmail,
      });
    eventAId = evA.body.data.event.id;

    const evB = await request(app)
      .post('/api/v1/events')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgBCookie)
      .send({
        title: `Upload Event B ${suffix}`,
        description: 'Event B description for upload testing.',
        category: 'Tech',
        mode: 'ONLINE',
        startAt,
        endAt,
        timezone: 'UTC',
        organizerName: 'Upload Org B',
        contactEmail: orgBEmail,
      });
    eventBId = evB.body.data.event.id;
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await prisma.event.deleteMany({
      where: { organizationId: { in: [orgAId, orgBId].filter(Boolean) } },
    });
    await prisma.organization.deleteMany({
      where: { email: { in: [orgAEmail, orgBEmail] } },
    });
    await disconnectPrisma();
  });

  it('rejects unauthenticated and cross-tenant upload/delete attempts', async () => {
    await request(app)
      .post(`/api/v1/events/${eventAId}/assets/banner`)
      .attach('file', VALID_PNG, { filename: 'banner.png', contentType: 'image/png' })
      .expect(401);

    const crossUpload = await request(app)
      .post(`/api/v1/events/${eventBId}/assets/banner`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .attach('file', VALID_PNG, { filename: 'banner.png', contentType: 'image/png' });
    expect(crossUpload.status).toBe(404);

    const crossDelete = await request(app)
      .delete(`/api/v1/events/${eventBId}/assets/banner`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie);
    expect(crossDelete.status).toBe(404);
  });

  it('rejects disallowed MIME type, spoofed image signature, and oversized files', async () => {
    const badMime = await request(app)
      .post(`/api/v1/events/${eventAId}/assets/banner`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .attach('file', Buffer.from('hello'), { filename: 'note.txt', contentType: 'text/plain' });
    expect(badMime.status).toBe(400);
    expect(badMime.body.error.code).toBe('INVALID_FILE_TYPE');

    const spoofedPng = await request(app)
      .post(`/api/v1/events/${eventAId}/assets/banner`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .attach('file', Buffer.from('<script>alert(1)</script>'), {
        filename: 'fake.png',
        contentType: 'image/png',
      });
    expect(spoofedPng.status).toBe(400);
    expect(spoofedPng.body.error.code).toBe('INVALID_FILE_TYPE');

    const oversized = Buffer.alloc(MAX_IMAGE_SIZE_BYTES + 1024, 0x00);
    VALID_PNG.copy(oversized, 0);
    const tooLarge = await request(app)
      .post(`/api/v1/events/${eventAId}/assets/banner`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .attach('file', oversized, { filename: 'huge.png', contentType: 'image/png' });
    expect(tooLarge.status).toBe(413);
    expect(tooLarge.body.error.code).toBe('FILE_TOO_LARGE');
  });

  it('fails honestly with 503 CLOUDINARY_UNCONFIGURED when Cloudinary credentials are absent', async () => {
    if (cloudinaryService.isCloudinaryConfigured()) {
      return;
    }

    const res = await request(app)
      .post(`/api/v1/events/${eventAId}/assets/banner`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .attach('file', VALID_PNG, { filename: 'banner.png', contentType: 'image/png' });

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('CLOUDINARY_UNCONFIGURED');
  });

  it('persists asset URL/publicId, cleans up replaced assets, and removes assets on DELETE', async () => {
    const uploadSpy = vi
      .spyOn(cloudinaryService, 'uploadImageBuffer')
      .mockResolvedValueOnce({
        secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/banner-1.png',
        publicId: 'event-platform/banner-1',
      })
      .mockResolvedValueOnce({
        secureUrl: 'https://res.cloudinary.com/demo/image/upload/v2/banner-2.png',
        publicId: 'event-platform/banner-2',
      });
    const deleteSpy = vi.spyOn(cloudinaryService, 'deleteImageAsset').mockResolvedValue();

    const first = await request(app)
      .post(`/api/v1/events/${eventAId}/assets/banner`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .attach('file', VALID_PNG, { filename: 'banner-1.png', contentType: 'image/png' });
    expect(first.status).toBe(200);
    expect(first.body.data.event.bannerPublicId).toBe('event-platform/banner-1');
    expect(uploadSpy).toHaveBeenCalledTimes(1);
    expect(deleteSpy).not.toHaveBeenCalled();

    const second = await request(app)
      .post(`/api/v1/events/${eventAId}/assets/banner`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie)
      .attach('file', VALID_PNG, { filename: 'banner-2.png', contentType: 'image/png' });
    expect(second.status).toBe(200);
    expect(second.body.data.event.bannerPublicId).toBe('event-platform/banner-2');
    expect(deleteSpy).toHaveBeenCalledWith('event-platform/banner-1');

    const removed = await request(app)
      .delete(`/api/v1/events/${eventAId}/assets/banner`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', orgACookie);
    expect(removed.status).toBe(200);
    expect(removed.body.data.event.bannerUrl).toBeNull();
    expect(removed.body.data.event.bannerPublicId).toBeNull();
    expect(deleteSpy).toHaveBeenCalledWith('event-platform/banner-2');
  });
});

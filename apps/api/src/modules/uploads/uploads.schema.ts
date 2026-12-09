import { z } from 'zod';

export const eventAssetParamsSchema = z.object({
  eventId: z.string().uuid('Invalid event ID'),
  assetType: z.enum(['banner', 'logo'], {
    errorMap: () => ({ message: 'Asset type must be banner or logo' }),
  }),
});

export type EventAssetType = 'banner' | 'logo';

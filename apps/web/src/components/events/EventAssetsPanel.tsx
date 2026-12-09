'use client';

import { useState, type ChangeEvent } from 'react';
import { ImageIcon, Trash2, Upload } from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  ApiClientError,
  deleteEventAsset,
  uploadEventAsset,
  type EventDetail,
} from '@/lib/api';

interface EventAssetsPanelProps {
  event: EventDetail;
  onUpdated: (patch: {
    bannerUrl: string | null;
    bannerPublicId: string | null;
    logoUrl: string | null;
    logoPublicId: string | null;
  }) => void;
}

export function EventAssetsPanel({ event, onUpdated }: EventAssetsPanelProps) {
  const [busyAsset, setBusyAsset] = useState<'banner' | 'logo' | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<'banner' | 'logo' | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  async function handleFileChange(assetType: 'banner' | 'logo', e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg('');
    setSuccessMsg('');
    setBusyAsset(assetType);

    try {
      const res = await uploadEventAsset(event.id, assetType, file);
      onUpdated({
        bannerUrl: res.event.bannerUrl,
        bannerPublicId: res.event.bannerPublicId,
        logoUrl: res.event.logoUrl,
        logoPublicId: res.event.logoPublicId,
      });
      setSuccessMsg(`${assetType === 'banner' ? 'Banner' : 'Logo'} uploaded cleanly.`);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setErrorMsg(error.message);
      } else {
        setErrorMsg('Unable to upload image.');
      }
    } finally {
      setBusyAsset(null);
    }
  }

  async function handleConfirmDelete() {
    if (!confirmRemove) return;
    const target = confirmRemove;
    setErrorMsg('');
    setSuccessMsg('');
    setBusyAsset(target);

    try {
      const res = await deleteEventAsset(event.id, target);
      onUpdated({
        bannerUrl: res.event.bannerUrl,
        bannerPublicId: res.event.bannerPublicId,
        logoUrl: res.event.logoUrl,
        logoPublicId: res.event.logoPublicId,
      });
      setSuccessMsg(`${target === 'banner' ? 'Banner' : 'Logo'} removed.`);
      setConfirmRemove(null);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setErrorMsg(error.message);
      } else {
        setErrorMsg('Unable to remove asset.');
      }
    } finally {
      setBusyAsset(null);
    }
  }

  return (
    <section
      aria-labelledby="assets-heading"
      className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
    >
      <div className="mb-4">
        <h2 id="assets-heading" className="text-base font-semibold text-slate-900">
          Event Media (Cloudinary)
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Server-mediated JPEG, PNG, or WebP uploads (max 5 MB).
        </p>
      </div>

      {errorMsg && (
        <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-900">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900">
          {successMsg}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {(['banner', 'logo'] as const).map((assetType) => {
          const url = assetType === 'banner' ? event.bannerUrl : event.logoUrl;
          const label = assetType === 'banner' ? 'Event Banner' : 'Event Logo';
          const inputId = `upload-${assetType}`;
          const isBusy = busyAsset === assetType;

          return (
            <div key={assetType} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-slate-900">{label}</span>
                {url && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setConfirmRemove(assetType)}
                    className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
                  >
                    <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                    Remove
                  </button>
                )}
              </div>

              <div className="mt-3 flex h-36 items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-white">
                {url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={url}
                    alt={`${event.title} ${assetType}`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1.5 text-xs text-slate-400">
                    <ImageIcon aria-hidden="true" className="h-6 w-6" />
                    <span>No {assetType} uploaded</span>
                  </div>
                )}
              </div>

              <div className="mt-3">
                <label
                  htmlFor={inputId}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
                >
                  <Upload aria-hidden="true" className="h-3.5 w-3.5" />
                  {isBusy ? 'Uploading...' : url ? `Replace ${assetType}` : `Upload ${assetType}`}
                </label>
                <input
                  id={inputId}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={isBusy}
                  onChange={(e) => void handleFileChange(assetType, e)}
                  className="sr-only"
                />
              </div>
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        open={confirmRemove !== null}
        title={`Remove ${confirmRemove === 'banner' ? 'event banner' : 'event logo'}?`}
        description="This removes the image from the event and deletes it from media storage."
        confirmLabel="Remove image"
        busy={busyAsset !== null}
        onCancel={() => setConfirmRemove(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </section>
  );
}

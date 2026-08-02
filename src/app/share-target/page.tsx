'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { getShareStagingBatch } from '@/lib/db';
import CertBatchForm from '@/components/CertBatchForm';

export default function ShareTargetPage() {
  return (
    <Suspense fallback={<main className="max-w-2xl mx-auto p-4">Loading…</main>}>
      <ShareTargetInner />
    </Suspense>
  );
}

function ShareTargetInner() {
  const searchParams = useSearchParams();
  const batchId = searchParams.get('batch');
  const error = searchParams.get('error');
  const presetContractNumber = searchParams.get('contract') ?? undefined;

  const [files, setFiles] = useState<File[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!batchId) return;
    let cancelled = false;
    getShareStagingBatch(batchId).then((batch) => {
      if (cancelled) return;
      if (!batch) {
        setLoadError(
          'These shared photos could not be found. If you just installed the app, open it once, then try sharing again.'
        );
        return;
      }
      // f.blob round-trips through IndexedDB as the original shared File, so
      // it normally already carries the real lastModified — but rebuild it
      // explicitly rather than assume, since re-wrapping in `new File(...)`
      // without passing lastModified silently resets it to "now" and would
      // quietly break the chronological-order fallback in lib/exif.ts.
      setFiles(
        batch.files.map((f) => {
          const lastModified = f.blob instanceof File ? f.blob.lastModified : Date.now();
          return new File([f.blob], f.name, { type: f.type, lastModified });
        })
      );
    });
    return () => {
      cancelled = true;
    };
  }, [batchId]);

  function handlePick(e: React.ChangeEvent<HTMLInputElement>) {
    const list = e.target.files;
    if (!list || list.length === 0) return;
    setFiles(Array.from(list));
  }

  return (
    <main className="max-w-2xl mx-auto p-4 space-y-4">
      <h1 className="text-xl font-semibold text-[#4a3323]">Add Photos</h1>

      {error && (
        <p className="text-red-600">Something went wrong receiving the shared photos. Please try again.</p>
      )}
      {loadError && <p className="text-red-600">{loadError}</p>}

      {!batchId && !files && (
        <label className="block border-2 border-dashed border-[#d8cdbb] rounded p-6 text-center cursor-pointer text-[#6f4e37]">
          <input type="file" accept="image/*" multiple className="hidden" onChange={handlePick} />
          Tap to pick photos from this device
        </label>
      )}

      {batchId && !files && !loadError && <p className="text-[#6f4e37]">Loading shared photos…</p>}

      {files && (
        <CertBatchForm files={files} batchId={batchId ?? undefined} presetContractNumber={presetContractNumber} />
      )}
    </main>
  );
}

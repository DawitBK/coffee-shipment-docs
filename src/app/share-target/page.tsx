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
      setFiles(batch.files.map((f) => new File([f.blob], f.name, { type: f.type })));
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

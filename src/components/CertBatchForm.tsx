'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { processIncomingFiles, type ProcessedPhoto } from '@/lib/intake';
import { ensureContract, addCertSection, addPhoto, listContracts, deleteShareStagingBatch } from '@/lib/db';

const LAST_CONTRACT_KEY = 'csd_last_contract';

interface Props {
  files: File[];
  /** Present when these files came from a share-target staging batch, so it can be cleaned up on commit. */
  batchId?: string;
  /** Preselect the contract this batch should be added to (e.g. adding another cert to a contract already open). */
  presetContractNumber?: string;
}

export default function CertBatchForm({ files, batchId, presetContractNumber }: Props) {
  const router = useRouter();
  const [processed, setProcessed] = useState<ProcessedPhoto[] | null>(null);
  const [processingError, setProcessingError] = useState<string | null>(null);

  const [contractNumber, setContractNumber] = useState(presetContractNumber ?? '');
  const [certNumber, setCertNumber] = useState('');
  const [coffeeType, setCoffeeType] = useState('');
  const [grade, setGrade] = useState('');
  const [contractOptions, setContractOptions] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // Reset review state for the newly-received batch of files (mount-time
    // sync from a prop the effect legitimately depends on).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProcessed(null);
    setProcessingError(null);
    processIncomingFiles(files)
      .then((result) => {
        if (!cancelled) setProcessed(result);
      })
      .catch(() => {
        if (!cancelled) setProcessingError('Could not read one or more photos. Try sharing them again.');
      });
    return () => {
      cancelled = true;
    };
  }, [files]);

  useEffect(() => {
    // Prefill from the last contract used on this device — a browser-only
    // read that has to happen after mount.
    if (!presetContractNumber && typeof window !== 'undefined') {
      const last = window.localStorage.getItem(LAST_CONTRACT_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (last) setContractNumber(last);
    }
    listContracts().then((contracts) => setContractOptions(contracts.map((c) => c.contractNumber)));
  }, [presetContractNumber]);

  const sortedProcessed = useMemo(
    () => (processed ? [...processed].sort((a, b) => a.capturedAt - b.capturedAt) : null),
    [processed]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const trimmedContract = contractNumber.trim();
    const trimmedCert = certNumber.trim();
    if (!trimmedContract || !trimmedCert) {
      setFormError('Contract number and cert number are required.');
      return;
    }
    if (!sortedProcessed || sortedProcessed.length === 0) {
      setFormError('No photos to add.');
      return;
    }

    setSubmitting(true);
    try {
      const contract = await ensureContract(trimmedContract);
      const section = await addCertSection({
        contractNumber: contract.contractNumber,
        certNumber: trimmedCert,
        coffeeType: coffeeType.trim(),
        grade: grade.trim(),
      });

      for (const p of sortedProcessed) {
        await addPhoto({
          id: crypto.randomUUID(),
          certSectionId: section.id,
          contractNumber: contract.contractNumber,
          fileBlob: p.fileBlob,
          thumbnailBlob: p.thumbnailBlob,
          capturedAt: p.capturedAt,
          exifSource: p.exifSource,
          receivedOrder: p.receivedOrder,
          originalFileName: p.originalFileName,
          mimeType: p.mimeType,
        });
      }

      window.localStorage.setItem(LAST_CONTRACT_KEY, contract.contractNumber);
      if (batchId) await deleteShareStagingBatch(batchId);

      router.push(`/contracts/${encodeURIComponent(contract.contractNumber)}`);
    } catch {
      setFormError('Something went wrong saving these photos. Please try again.');
      setSubmitting(false);
    }
  }

  if (processingError) {
    return <p className="text-red-600">{processingError}</p>;
  }

  if (!sortedProcessed) {
    return <p className="text-[#6f4e37]">Processing {files.length} photo(s)…</p>;
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <h2 className="font-medium text-[#4a3323] mb-2">{sortedProcessed.length} photo(s), chronological order</h2>
        <div className="grid grid-cols-3 gap-2">
          {sortedProcessed.map((p, i) => (
            <PhotoPreview key={i} photo={p} index={i} />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Contract number">
          <input
            list="contract-options"
            value={contractNumber}
            onChange={(e) => setContractNumber(e.target.value)}
            className="w-full border border-[#d8cdbb] rounded px-3 py-2"
            required
          />
          <datalist id="contract-options">
            {contractOptions.map((c) => (
              <option value={c} key={c} />
            ))}
          </datalist>
        </Field>
        <Field label="Cert number">
          <input
            value={certNumber}
            onChange={(e) => setCertNumber(e.target.value)}
            className="w-full border border-[#d8cdbb] rounded px-3 py-2"
            required
          />
        </Field>
        <Field label="Coffee type">
          <input
            value={coffeeType}
            onChange={(e) => setCoffeeType(e.target.value)}
            className="w-full border border-[#d8cdbb] rounded px-3 py-2"
          />
        </Field>
        <Field label="Grade">
          <input
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            className="w-full border border-[#d8cdbb] rounded px-3 py-2"
          />
        </Field>
      </div>

      {formError && <p className="text-sm text-red-600">{formError}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="w-full bg-[#6f4e37] text-white rounded px-3 py-2 font-medium disabled:opacity-60"
      >
        {submitting ? 'Saving…' : 'Add to contract'}
      </button>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-sm text-[#6f4e37] mb-1">{label}</span>
      {children}
    </label>
  );
}

function PhotoPreview({ photo, index }: { photo: ProcessedPhoto; index: number }) {
  const url = useMemo(() => URL.createObjectURL(photo.thumbnailBlob), [photo.thumbnailBlob]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  return (
    <div className="relative rounded overflow-hidden border border-[#d8cdbb] bg-white">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={`Photo ${index + 1}`} className="w-full h-24 object-cover" />
      <span className="absolute top-1 left-1 bg-black/60 text-white text-xs rounded px-1">{index + 1}</span>
      {photo.exifSource === 'fallback-order' && (
        <span className="absolute bottom-1 left-1 right-1 bg-amber-600/90 text-white text-[10px] rounded px-1 text-center">
          no EXIF — used order
        </span>
      )}
    </div>
  );
}

'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { getContract, listCertSections, listPhotos, deleteCertSection } from '@/lib/db';
import type { Contract, CertSection, Photo } from '@/types';
import FinalizeButton from '@/components/FinalizeButton';

interface SectionWithPhotos extends CertSection {
  photos: Photo[];
}

export default function ContractDetailPage() {
  const params = useParams<{ contractNumber: string }>();
  const contractNumber = decodeURIComponent(params.contractNumber);

  const [contract, setContract] = useState<Contract | null | undefined>(undefined);
  const [sections, setSections] = useState<SectionWithPhotos[]>([]);

  const load = useCallback(async () => {
    const [c, secs] = await Promise.all([getContract(contractNumber), listCertSections(contractNumber)]);
    setContract(c ?? null);
    const withPhotos = await Promise.all(secs.map(async (s) => ({ ...s, photos: await listPhotos(s.id) })));
    setSections(withPhotos);
  }, [contractNumber]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  async function handleDeleteSection(id: string) {
    if (!confirm('Remove this cert-number batch and its photos?')) return;
    await deleteCertSection(id, contractNumber);
    load();
  }

  if (contract === undefined) {
    return <main className="max-w-2xl mx-auto p-4">Loading…</main>;
  }

  return (
    <main className="max-w-2xl mx-auto p-4 space-y-6 w-full">
      <div className="flex items-start justify-between">
        <div>
          <Link href="/" className="text-sm text-[#6f4e37]">
            &larr; All contracts
          </Link>
          <h1 className="text-xl font-semibold text-[#4a3323]">Contract {contractNumber}</h1>
        </div>
        <span
          className={`text-xs rounded px-2 py-1 h-fit ${
            contract?.status === 'finalized' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'
          }`}
        >
          {contract?.status === 'finalized' ? 'Finalized' : 'Draft'}
        </span>
      </div>

      <Link
        href={`/share-target?contract=${encodeURIComponent(contractNumber)}`}
        className="inline-block bg-[#6f4e37] text-white rounded px-3 py-2 text-sm font-medium"
      >
        + Add cert-number batch
      </Link>

      {sections.length === 0 && <p className="text-[#6f4e37]">No cert-number batches added yet.</p>}

      <ul className="space-y-3">
        {sections.map((s) => (
          <li key={s.id} className="bg-white border border-[#e5dbc9] rounded p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="font-medium text-[#4a3323]">Cert {s.certNumber}</span>
              <button onClick={() => handleDeleteSection(s.id)} className="text-xs text-red-600">
                Remove
              </button>
            </div>
            <p className="text-xs text-[#6f4e37] mb-2">
              {s.coffeeType || '—'} · {s.grade || '—'} · {s.photos.length} photo(s)
            </p>
            <div className="grid grid-cols-6 gap-1">
              {[...s.photos]
                .sort((a, b) => a.capturedAt - b.capturedAt)
                .map((p) => (
                  <PhotoThumb key={p.id} photo={p} />
                ))}
            </div>
          </li>
        ))}
      </ul>

      {contract && <FinalizeButton contractNumber={contractNumber} disabled={sections.length === 0} onFinalized={load} />}
    </main>
  );
}

function PhotoThumb({ photo }: { photo: Photo }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    const objUrl = URL.createObjectURL(photo.thumbnailBlob);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(objUrl);
    return () => URL.revokeObjectURL(objUrl);
  }, [photo.thumbnailBlob]);

  if (!url) return <div className="w-full aspect-square bg-[#eee] rounded" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" className="w-full aspect-square object-cover rounded" />;
}

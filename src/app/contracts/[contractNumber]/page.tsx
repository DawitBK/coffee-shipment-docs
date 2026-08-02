'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { getContract, listCertSections, listPhotos, deleteCertSection } from '@/lib/db';
import type { Contract, CertSection, Photo } from '@/types';
import FinalizeButton from '@/components/FinalizeButton';
import CertSectionCard from '@/components/CertSectionCard';
import EditableContractHeading from '@/components/EditableContractHeading';
import DeleteContractButton from '@/components/DeleteContractButton';

interface SectionWithPhotos extends CertSection {
  photos: Photo[];
}

export default function ContractDetailPage() {
  const params = useParams<{ contractNumber: string }>();
  const router = useRouter();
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

  function handleRenamed(newContractNumber: string) {
    router.replace(`/contracts/${encodeURIComponent(newContractNumber)}`);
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
          <EditableContractHeading contractNumber={contractNumber} onRenamed={handleRenamed} />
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
          <CertSectionCard key={s.id} section={s} onUpdated={load} onDelete={() => handleDeleteSection(s.id)} />
        ))}
      </ul>

      {contract && (
        <FinalizeButton
          contractNumber={contractNumber}
          disabled={sections.length === 0}
          alreadyFinalized={contract.status === 'finalized'}
          onFinalized={load}
        />
      )}

      <div className="pt-4 border-t border-[#e5dbc9]">
        <DeleteContractButton
          contractNumber={contractNumber}
          onDeleted={() => router.push('/')}
          label="Delete this contract"
          className="w-full border border-red-300 text-red-600 rounded px-3 py-2 text-sm font-medium disabled:opacity-60"
        />
      </div>
    </main>
  );
}

'use client';

import { useState } from 'react';
import { listCertSections, listPhotos, finalizeContract } from '@/lib/db';
import { buildPdfBlob, blobToDataUrl, type PdfContractInput, type PdfCertSectionInput } from '@/lib/pdf';

interface Props {
  contractNumber: string;
  disabled?: boolean;
  alreadyFinalized?: boolean;
  onFinalized?: () => void;
}

export default function FinalizeButton({ contractNumber, disabled, alreadyFinalized, onFinalized }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);

  async function handleFinalize() {
    setBusy(true);
    setError(null);
    setPdfBlob(null);
    try {
      const sections = await listCertSections(contractNumber);
      if (sections.length === 0) {
        setError('Add at least one cert-number batch before finalizing.');
        return;
      }

      const sectionInputs: PdfCertSectionInput[] = [];
      for (const section of sections) {
        const photos = await listPhotos(section.id);
        const sorted = [...photos].sort((a, b) => a.capturedAt - b.capturedAt);
        const photoInputs = await Promise.all(
          sorted.map(async (photo) => ({
            dataUrl: await blobToDataUrl(photo.fileBlob),
            capturedAt: photo.capturedAt,
          }))
        );
        sectionInputs.push({
          certNumber: section.certNumber,
          coffeeType: section.coffeeType,
          grade: section.grade,
          photos: photoInputs,
        });
      }

      // Cert sections themselves are ordered by their earliest photo, so the
      // whole document reads chronologically across sections too.
      sectionInputs.sort((a, b) => (a.photos[0]?.capturedAt ?? 0) - (b.photos[0]?.capturedAt ?? 0));

      const data: PdfContractInput = { contractNumber, sections: sectionInputs };
      const blob = await buildPdfBlob(data);
      setPdfBlob(blob);

      await finalizeContract(contractNumber);

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${contractNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);

      onFinalized?.();
    } catch {
      setError('Something went wrong generating the PDF. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function handleShare() {
    if (!pdfBlob) return;
    const file = new File([pdfBlob], `${contractNumber}.pdf`, { type: 'application/pdf' });
    const nav = navigator as Navigator & {
      canShare?: (data: { files: File[] }) => boolean;
      share?: (data: { files: File[]; title?: string }) => Promise<void>;
    };
    if (nav.canShare?.({ files: [file] }) && nav.share) {
      try {
        await nav.share({ files: [file], title: `Contract ${contractNumber}` });
      } catch {
        // user cancelled the native share sheet — nothing to do
      }
    }
  }

  return (
    <div className="space-y-2">
      <button
        onClick={handleFinalize}
        disabled={disabled || busy}
        className="w-full bg-[#2f6f4e] text-white rounded px-3 py-2 font-medium disabled:opacity-60"
      >
        {busy ? 'Generating PDF…' : alreadyFinalized ? 'Regenerate PDF with edits' : 'Finalize & Download PDF'}
      </button>
      {pdfBlob && (
        <button
          onClick={handleShare}
          className="w-full border border-[#2f6f4e] text-[#2f6f4e] rounded px-3 py-2 font-medium"
        >
          Share…
        </button>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { updateCertSection } from '@/lib/db';
import type { CertSection, Photo } from '@/types';

interface Props {
  section: CertSection & { photos: Photo[] };
  onUpdated: () => void;
  onDelete: () => void;
}

export default function CertSectionCard({ section, onUpdated, onDelete }: Props) {
  const [editing, setEditing] = useState(false);
  const [certNumber, setCertNumber] = useState(section.certNumber);
  const [coffeeType, setCoffeeType] = useState(section.coffeeType);
  const [grade, setGrade] = useState(section.grade);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function startEditing() {
    setCertNumber(section.certNumber);
    setCoffeeType(section.coffeeType);
    setGrade(section.grade);
    setError(null);
    setEditing(true);
  }

  async function handleSave() {
    const trimmedCert = certNumber.trim();
    if (!trimmedCert) {
      setError('Cert number is required.');
      return;
    }
    setSaving(true);
    try {
      await updateCertSection(section.id, {
        certNumber: trimmedCert,
        coffeeType: coffeeType.trim(),
        grade: grade.trim(),
      });
      setEditing(false);
      onUpdated();
    } catch {
      setError('Could not save changes. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  if (editing) {
    return (
      <li className="bg-white border border-[#e5dbc9] rounded p-3 space-y-2">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <label className="block">
            <span className="block text-xs text-[#6f4e37] mb-1">Cert number</span>
            <input
              value={certNumber}
              onChange={(e) => setCertNumber(e.target.value)}
              className="w-full border border-[#d8cdbb] rounded px-2 py-1 text-sm"
            />
          </label>
          <label className="block">
            <span className="block text-xs text-[#6f4e37] mb-1">Coffee type</span>
            <input
              value={coffeeType}
              onChange={(e) => setCoffeeType(e.target.value)}
              className="w-full border border-[#d8cdbb] rounded px-2 py-1 text-sm"
            />
          </label>
          <label className="block">
            <span className="block text-xs text-[#6f4e37] mb-1">Grade</span>
            <input
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              className="w-full border border-[#d8cdbb] rounded px-2 py-1 text-sm"
            />
          </label>
        </div>
        {error && <p className="text-xs text-red-600">{error}</p>}
        <div className="flex gap-2">
          <button
            onClick={handleSave}
            disabled={saving}
            className="bg-[#6f4e37] text-white rounded px-3 py-1 text-xs font-medium disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
          <button
            onClick={() => setEditing(false)}
            disabled={saving}
            className="border border-[#d8cdbb] rounded px-3 py-1 text-xs"
          >
            Cancel
          </button>
        </div>
      </li>
    );
  }

  return (
    <li className="bg-white border border-[#e5dbc9] rounded p-3">
      <div className="flex items-center justify-between mb-2">
        <span className="font-medium text-[#4a3323]">Cert {section.certNumber}</span>
        <div className="flex gap-3">
          <button onClick={startEditing} className="text-xs text-[#6f4e37]">
            Edit
          </button>
          <button onClick={onDelete} className="text-xs text-red-600">
            Remove
          </button>
        </div>
      </div>
      <p className="text-xs text-[#6f4e37] mb-2">
        {section.coffeeType || '—'} · {section.grade || '—'} · {section.photos.length} photo(s)
      </p>
      <div className="grid grid-cols-6 gap-1">
        {[...section.photos]
          .sort((a, b) => a.capturedAt - b.capturedAt)
          .map((p) => (
            <PhotoThumb key={p.id} photo={p} />
          ))}
      </div>
    </li>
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

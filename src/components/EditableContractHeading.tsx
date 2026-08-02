'use client';

import { useState } from 'react';
import { renameContract } from '@/lib/db';

interface Props {
  contractNumber: string;
  onRenamed: (newContractNumber: string) => void;
}

export default function EditableContractHeading({ contractNumber, onRenamed }: Props) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(contractNumber);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function startEditing() {
    setValue(contractNumber);
    setError(null);
    setEditing(true);
  }

  async function handleSave() {
    const trimmed = value.trim();
    if (!trimmed) {
      setError('Contract number is required.');
      return;
    }
    if (trimmed === contractNumber) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      await renameContract(contractNumber, trimmed);
      setEditing(false);
      onRenamed(trimmed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not rename this contract.');
    } finally {
      setSaving(false);
    }
  }

  if (editing) {
    return (
      <div className="space-y-2">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoFocus
          className="border border-[#d8cdbb] rounded px-2 py-1 text-xl font-semibold text-[#4a3323]"
        />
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
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <h1 className="text-xl font-semibold text-[#4a3323]">Contract {contractNumber}</h1>
      <button onClick={startEditing} className="text-xs text-[#6f4e37] underline">
        Edit
      </button>
    </div>
  );
}

'use client';

import { useState } from 'react';
import { deleteContract } from '@/lib/db';

interface Props {
  contractNumber: string;
  onDeleted: () => void;
  className?: string;
  label?: string;
}

export default function DeleteContractButton({ contractNumber, onDeleted, className, label }: Props) {
  const [busy, setBusy] = useState(false);

  async function handleClick(e: React.MouseEvent) {
    // Rows on the home page nest this inside a <Link> — stop it from also
    // triggering navigation.
    e.preventDefault();
    e.stopPropagation();

    const typed = window.prompt(
      `Delete contract "${contractNumber}" — this permanently erases every cert section and photo under it, with no undo.\n\nType the contract number to confirm:`
    );
    if (typed === null) return;
    if (typed.trim() !== contractNumber) {
      window.alert("That didn't match — nothing was deleted.");
      return;
    }

    setBusy(true);
    try {
      await deleteContract(contractNumber);
      onDeleted();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={busy}
      className={className ?? 'text-xs text-red-600 disabled:opacity-60'}
    >
      {busy ? 'Deleting…' : (label ?? 'Delete')}
    </button>
  );
}

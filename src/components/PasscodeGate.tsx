'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { isAuthed, setAuthed, checkPasscode } from '@/lib/passcode';

export default function PasscodeGate({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [authed, setAuthedState] = useState(false);
  const [input, setInput] = useState('');
  const [error, setError] = useState(false);

  useEffect(() => {
    // Reading localStorage has to happen client-side, after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAuthedState(isAuthed());
    setReady(true);
  }, []);

  if (!ready) return null;

  if (!authed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f5f0e8] px-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (checkPasscode(input)) {
              setAuthed();
              setAuthedState(true);
            } else {
              setError(true);
            }
          }}
          className="bg-white rounded-lg shadow p-6 w-full max-w-sm space-y-4"
        >
          <h1 className="text-lg font-semibold text-[#4a3323]">Coffee Shipment Docs</h1>
          <input
            type="password"
            inputMode="numeric"
            autoFocus
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              setError(false);
            }}
            placeholder="Passcode"
            className="w-full border border-[#d8cdbb] rounded px-3 py-2 text-[#4a3323]"
          />
          {error && <p className="text-sm text-red-600">Wrong passcode.</p>}
          <button
            type="submit"
            className="w-full bg-[#6f4e37] text-white rounded px-3 py-2 font-medium"
          >
            Enter
          </button>
        </form>
      </div>
    );
  }

  return <>{children}</>;
}

import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { getTenancyDuration } from '@/data/rooms';
import { focusRing, glassSurface } from '@/styles/tokens';
import type { Room } from '@/types';

type TextFieldKey = 'name' | 'phone' | 'id' | 'occupation' | 'date' | 'emergency' | 'email';

const FIELDS: {
  key: TextFieldKey | 'rent';
  label: string;
  type?: string;
  placeholder?: string;
}[] = [
  { key: 'name', label: 'Full name', placeholder: 'Tenant’s full name' },
  { key: 'phone', label: 'Phone number', type: 'tel', placeholder: '+91' },
  { key: 'id', label: 'Aadhar / ID', placeholder: 'Identification number' },
  { key: 'occupation', label: 'Occupation', placeholder: 'What do they do?' },
  { key: 'date', label: 'Move-in date', type: 'date' },
  { key: 'rent', label: 'Monthly rent (₹)', type: 'number' },
  { key: 'emergency', label: 'Emergency contact', type: 'tel' },
  { key: 'email', label: 'Email address', type: 'email' },
];

export function TenantModal({
  room,
  onClose,
  onSave,
  onVacate,
}: {
  room: Room;
  onClose: () => void;
  onSave: (room: Room) => void;
  onVacate: (roomNumber: number) => void;
}) {
  const [draft, setDraft] = useState<Room>(room);
  const [rentInput, setRentInput] = useState(String(room.rent));
  const [confirmVacate, setConfirmVacate] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const isOccupied = Boolean(room.name);
  const duration = getTenancyDuration(draft.date);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const firstInput = panelRef.current?.querySelector<HTMLInputElement>('input');
    firstInput?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key === 'Tab') {
        const items = panelRef.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), textarea:not(:disabled)',
        );
        if (!items?.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previous?.focus();
    };
  }, [onClose]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsedRent = Number(rentInput);
    if (!Number.isFinite(parsedRent) || parsedRent < 1) return;
    onSave({
      ...draft,
      name: draft.name.trim(),
      phone: draft.phone.trim(),
      id: draft.id.trim(),
      occupation: draft.occupation.trim(),
      emergency: draft.emergency.trim(),
      email: draft.email.trim(),
      notes: draft.notes.trim(),
      rent: Math.round(parsedRent),
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060611]/75 p-4 backdrop-blur-xl"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className={`${glassSurface} max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-[36px] bg-gradient-to-br from-[#244e54]/95 to-[#1b2540]/95 p-7 motion-safe:animate-[sheet-arrive_400ms_cubic-bezier(0.16,1,0.3,1)]`}
      >
        <div aria-hidden="true" className="mx-auto mb-5 h-1 w-10 rounded-full bg-white/35" />

        <div className="mb-6 flex items-start justify-between gap-3">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <p className="text-xs font-medium uppercase tracking-[.18em] text-violet-300">
                Room {room.number} · Floor {Math.ceil(room.number / 6)}
              </p>
              {duration && (
                <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] text-slate-200">
                  {duration}
                </span>
              )}
            </div>
            <h2 id="modal-title" className="text-2xl font-semibold">
              {isOccupied ? 'Edit tenant' : 'A new place to call home.'}
            </h2>
          </div>

          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className={`${focusRing} flex min-h-11 w-11 items-center justify-center rounded-full hover:bg-white/10`}
          >
            <Icon name="close" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {FIELDS.map((field) => {
              const isRent = field.key === 'rent';
              const value = isRent ? rentInput : draft[field.key];
              return (
                <label key={field.key} className="text-sm text-slate-300">
                  {field.label}
                  <input
                    required={field.key === 'name' || isRent}
                    min={isRent ? 1 : undefined}
                    type={field.type || 'text'}
                    value={value}
                    placeholder={field.placeholder}
                    onChange={(e) => {
                      if (isRent) {
                        setRentInput(e.target.value);
                      } else {
                        setDraft({ ...draft, [field.key]: e.target.value });
                      }
                    }}
                    className={`${focusRing} mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-black/15 px-3 text-sm text-white transition focus:border-violet-400 focus:shadow-[0_0_18px_#9565ff20]`}
                  />
                </label>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/15 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-slate-200">Current rent status</p>
              <p className="text-xs text-slate-300">
                Toggle whether this month’s rent has been received.
              </p>
            </div>
            <button
              type="button"
              aria-pressed={draft.paid}
              onClick={() => setDraft((prev) => ({ ...prev, paid: !prev.paid }))}
              className={`${focusRing} flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition ${
                draft.paid
                  ? 'border-emerald-300/20 bg-emerald-400/15 text-emerald-200'
                  : 'border-rose-300/25 bg-rose-400/15 text-rose-200'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  draft.paid ? 'bg-emerald-300' : 'bg-rose-300'
                }`}
              />
              {draft.paid ? 'Paid' : 'Unpaid'}
              <Icon name={draft.paid ? 'check' : 'close'} className="h-3 w-3" />
            </button>
          </div>

          <label className="mt-4 block text-sm text-slate-300">
            Notes
            <textarea
              rows={3}
              value={draft.notes}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              placeholder="Anything worth remembering…"
              className={`${focusRing} mt-2 w-full resize-none rounded-xl border border-white/10 bg-black/15 p-3 text-white`}
            />
          </label>

          <p className="mt-3 text-xs text-slate-300">
            Saved automatically in this browser’s local storage.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            {isOccupied ? (
              confirmVacate ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onVacate(room.number)}
                    className={`${focusRing} min-h-11 rounded-xl border border-rose-300/35 bg-rose-500/25 px-4 text-sm font-medium text-rose-100 hover:bg-rose-500/35`}
                  >
                    Confirm vacate
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmVacate(false)}
                    className={`${focusRing} min-h-11 rounded-xl px-3 text-sm text-slate-300 hover:bg-white/5`}
                  >
                    Keep
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmVacate(true)}
                  className={`${focusRing} flex min-h-11 items-center gap-2 rounded-xl border border-rose-300/20 bg-rose-400/10 px-4 text-sm text-rose-200 transition hover:bg-rose-400/20`}
                >
                  <Icon name="trash" className="h-4 w-4" />
                  Vacate room
                </button>
              )
            ) : (
              <span />
            )}

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className={`${focusRing} min-h-11 rounded-xl px-5 text-sm hover:bg-white/5`}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={`${focusRing} min-h-11 rounded-xl border border-violet-300/40 bg-gradient-to-b from-violet-500 to-violet-700 px-6 text-sm font-medium shadow-[0_4px_22px_#8b5cf644]`}
              >
                Save tenant
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

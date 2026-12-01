import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { formatMoney } from '@/data/rooms';
import { focusRing, glassSurface } from '@/styles/tokens';
import type { ViewName } from '@/types';

export function Header({
  view,
  motion,
  collected,
  expected,
  unpaidCount,
  onToggleMotion,
  onStartNewMonth,
  onMarkAllPaid,
  onResetDemo,
}: {
  view: ViewName;
  motion: boolean;
  collected: number;
  expected: number;
  unpaidCount: number;
  onToggleMotion: () => void;
  onStartNewMonth: () => void;
  onMarkAllPaid: () => void;
  onResetDemo: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'new-month' | 'reset' | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) {
      setConfirmAction(null);
      return;
    }
    function handlePointer(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenuOpen(false);
    }
    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  return (
    <header
      className={`${glassSurface} relative z-30 mx-5 mt-4 flex min-h-[66px] items-center justify-between gap-3 rounded-full px-5 md:mx-8 md:px-6`}
    >
      <div className="flex items-center gap-2 text-sm text-slate-300">
        <Icon name="building" className="h-4 w-4 text-violet-300" />
        <span className="hidden sm:inline">My workspace</span>
        <span className="mx-2 text-slate-500">/</span>
        <span className="font-medium text-slate-100">{view}</span>
      </div>

      <div className="flex items-center gap-2 sm:gap-4">
        <button
          type="button"
          aria-label={motion ? 'Pause ambient animations' : 'Enable ambient animations'}
          aria-pressed={motion}
          onClick={onToggleMotion}
          className={`${focusRing} flex min-h-11 items-center gap-2 rounded-full border border-teal-100/15 bg-teal-100/5 px-3 text-xs text-teal-100 transition hover:bg-teal-100/10`}
        >
          <span aria-hidden="true" className="text-base">
            {motion ? 'Ⅱ' : '▷'}
          </span>
          <span className="hidden sm:inline">Ambient motion</span>
        </button>

        <div ref={menuRef} className="relative">
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            onClick={() => setMenuOpen((prev) => !prev)}
            className={`${glassSurface} ${focusRing} flex min-h-11 items-center gap-2 rounded-full px-3 text-xs transition hover:bg-white/10 sm:px-4`}
          >
            <span className="h-2 w-2 rounded-full bg-teal-200" />
            <span>Sunrise Residency</span>
            <Icon
              name="chevron"
              className={`h-3 w-3 transition-transform ${menuOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className={`${glassSurface} absolute right-0 mt-2 w-72 rounded-2xl bg-[#102631]/95 p-3 shadow-2xl`}
            >
              <div className="mb-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
                <p className="text-xs font-medium text-slate-300">Monthly collection</p>
                <p className="mt-1 text-sm font-semibold text-white">
                  {formatMoney(collected)}{' '}
                  <span className="font-normal text-slate-300">/ {formatMoney(expected)}</span>
                </p>
              </div>

              <div className="space-y-1 text-xs">
                {unpaidCount > 0 && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onMarkAllPaid();
                      setMenuOpen(false);
                    }}
                    className={`${focusRing} flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-emerald-200 transition hover:bg-emerald-400/10`}
                  >
                    <Icon name="check" className="h-4 w-4" />
                    Mark all due ({unpaidCount}) as paid
                  </button>
                )}

                {confirmAction === 'new-month' ? (
                  <div className="rounded-xl border border-amber-300/20 bg-amber-400/10 p-2.5">
                    <p className="text-amber-100">Mark all occupied rooms unpaid for a new month?</p>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onStartNewMonth();
                          setMenuOpen(false);
                        }}
                        className="rounded-lg bg-amber-400/25 px-2.5 py-1.5 font-medium text-amber-100 hover:bg-amber-400/35"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction(null)}
                        className="rounded-lg px-2.5 py-1.5 text-slate-300 hover:bg-white/5"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => setConfirmAction('new-month')}
                    className={`${focusRing} flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-slate-200 transition hover:bg-white/10`}
                  >
                    <Icon name="wallet" className="h-4 w-4 text-violet-300" />
                    Start new billing cycle
                  </button>
                )}

                {confirmAction === 'reset' ? (
                  <div className="rounded-xl border border-rose-300/20 bg-rose-400/10 p-2.5">
                    <p className="text-rose-100">Restore default 18 sample rooms?</p>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onResetDemo();
                          setMenuOpen(false);
                        }}
                        className="rounded-lg bg-rose-500/30 px-2.5 py-1.5 font-medium text-rose-100 hover:bg-rose-500/40"
                      >
                        Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction(null)}
                        className="rounded-lg px-2.5 py-1.5 text-slate-300 hover:bg-white/5"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => setConfirmAction('reset')}
                    className={`${focusRing} flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-slate-300 transition hover:bg-white/10`}
                  >
                    <Icon name="refresh" className="h-4 w-4 text-slate-300" />
                    Reset sample data
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

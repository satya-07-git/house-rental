import { Icon } from '@/components/Icon';
import { formatMoney, getTenancyDuration } from '@/data/rooms';
import { focusRing } from '@/styles/tokens';
import type { Room } from '@/types';

export function RoomCard({
  room,
  index,
  motion,
  onEdit,
  onTogglePaid,
}: {
  room: Room;
  index: number;
  motion: boolean;
  onEdit: () => void;
  onTogglePaid: () => void;
}) {
  const occupied = Boolean(room.name);
  const duration = occupied ? getTenancyDuration(room.date) : null;

  return (
    <article
      style={{ animationDelay: `${index * 35}ms` }}
      className={`group relative isolate flex min-h-[218px] min-w-0 flex-col overflow-hidden rounded-[28px] border p-[18px] transition duration-500 motion-safe:hover:-translate-y-1 motion-safe:active:scale-[0.98] ${
        motion ? 'motion-safe:animate-[card-arrive_650ms_cubic-bezier(0.16,1,0.3,1)_backwards]' : ''
      } ${
        occupied
          ? 'border-teal-100/25 bg-gradient-to-br from-teal-200/[0.12] via-cyan-300/[0.035] to-indigo-300/[0.10] hover:border-white/45 hover:shadow-[inset_0_1px_1px_#ffffff80,0_18px_40px_#031c2260,0_0_26px_#5eead420]'
          : 'border-dashed border-blue-100/25 bg-gradient-to-br from-slate-200/[0.07] to-blue-300/[0.035]'
      } shadow-[inset_0_1px_1px_#ffffff50,inset_0_-1px_1px_#a5b4fc20,0_10px_25px_#05071d30] backdrop-blur-2xl backdrop-saturate-150`}
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -inset-y-12 -left-1/2 -z-10 w-1/3 -translate-x-full rotate-[25deg] bg-gradient-to-r from-transparent via-white/10 to-transparent ${
          motion
            ? 'motion-safe:transition-transform motion-safe:duration-1000 motion-safe:group-hover:translate-x-[650%]'
            : ''
        }`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_0%_0%,#ffffff18,transparent_55%)] transition duration-500 group-hover:bg-white/[0.035]"
      />
      <div className="pointer-events-none absolute left-[10%] right-[10%] top-0 h-px bg-gradient-to-r from-transparent via-white/70 to-transparent" />

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit room ${room.number}`}
          className={`${focusRing} -my-1 min-h-11 rounded-lg text-[32px] font-semibold tracking-[-1px]`}
        >
          {room.number}
          <span className="ml-2 text-xs font-normal tracking-normal text-slate-300">Room</span>
        </button>
        <span
          className={`flex h-8 w-8 items-center justify-center rounded-full border border-white/10 shadow-[inset_0_1px_0_#ffffff20] ${
            occupied ? 'bg-violet-300/15 text-violet-200' : 'text-slate-300'
          }`}
        >
          <Icon name="home" className="h-4 w-4" />
        </span>
      </div>

      {occupied ? (
        <>
          <p className="mt-2 truncate text-sm font-medium text-slate-200">{room.name}</p>
          {(room.occupation || duration) && (
            <p className="mt-0.5 truncate text-[11px] text-slate-300/80">
              {[room.occupation, duration].filter(Boolean).join(' · ')}
            </p>
          )}
          <p className="mt-1.5 text-xs text-slate-300">
            Monthly rent{' '}
            <span className="ml-1 font-medium text-slate-100">{formatMoney(room.rent)}</span>
          </p>

          <div className="mt-auto flex items-center justify-between gap-1 pt-5">
            <button
              type="button"
              onClick={onTogglePaid}
              aria-label={`Mark room ${room.number} ${room.paid ? 'unpaid' : 'paid'}`}
              aria-pressed={room.paid}
              className={`${focusRing} flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-all duration-300 ${
                room.paid
                  ? 'border-emerald-300/15 bg-emerald-400/10 text-emerald-200 shadow-[inset_0_1px_5px_#6ee7b710,0_0_14px_#34d3990b]'
                  : 'border-rose-300/20 bg-rose-400/10 text-rose-200 shadow-[inset_0_1px_5px_#fda4af10,0_0_16px_#fb71851a]'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  room.paid
                    ? 'bg-emerald-300 shadow-[0_0_7px_#6ee7b7]'
                    : 'bg-rose-300 shadow-[0_0_7px_#fda4af]'
                }`}
              />
              {room.paid ? 'Paid' : 'Unpaid'}
              <Icon name={room.paid ? 'check' : 'close'} className="h-3 w-3" />
            </button>

            <button
              type="button"
              onClick={onEdit}
              aria-label={`View ${room.name}'s details`}
              className={`${focusRing} flex min-h-11 w-9 items-center justify-center rounded-full text-slate-300 transition hover:bg-white/10 hover:text-white`}
            >
              <Icon name="arrow" className="h-4 w-4" />
            </button>
          </div>
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center pt-2">
          <p className="mb-3 text-center text-sm text-slate-300">Ready for a new beginning</p>
          <button
            type="button"
            onClick={onEdit}
            className={`${focusRing} flex min-h-11 items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 text-xs font-medium text-slate-200 shadow-[inset_0_1px_0_#ffffff10] hover:bg-violet-400/15`}
          >
            <Icon name="plus" className="h-3.5 w-3.5" />
            Add tenant
          </button>
        </div>
      )}
    </article>
  );
}

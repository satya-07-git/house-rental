import { Icon } from '@/components/Icon';
import { focusRing, glassSurface } from '@/styles/tokens';
import type { IconName, ViewName } from '@/types';

const NAV_ITEMS: { name: ViewName; icon: IconName }[] = [
  { name: 'Overview', icon: 'grid' },
  { name: 'Rooms', icon: 'home' },
  { name: 'Tenants', icon: 'people' },
  { name: 'Payments', icon: 'wallet' },
];

export function Sidebar({
  view,
  totalRooms,
  onNavigate,
}: {
  view: ViewName;
  totalRooms: number;
  onNavigate: (name: ViewName) => void;
}) {
  return (
    <aside
      className={`${glassSurface} fixed bottom-4 left-4 top-4 z-20 hidden w-[200px] flex-col rounded-[32px] px-4 py-7 lg:flex`}
    >
      <a
        href="#"
        onClick={(e) => {
          e.preventDefault();
          onNavigate('Overview');
        }}
        className={`${focusRing} flex min-h-11 items-center gap-2.5 rounded-lg px-2 text-[23px] font-semibold tracking-tight`}
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-violet-300/30 bg-gradient-to-br from-violet-400/80 to-violet-700 shadow-[0_0_24px_#8b5cf636]">
          <Icon name="building" className="h-5 w-5" />
        </span>
        RentEase
        <span className="-ml-1 -mt-4 h-1 w-1 rounded-full bg-violet-300" />
      </a>

      <p className="mb-3 mt-12 px-3 text-xs font-medium uppercase tracking-[.16em] text-slate-300">
        Workspace
      </p>

      <nav className="space-y-2" aria-label="Workspace navigation">
        {NAV_ITEMS.map(({ name, icon }) => (
          <button
            key={name}
            type="button"
            onClick={() => onNavigate(name)}
            aria-current={view === name ? 'page' : undefined}
            className={`${focusRing} flex min-h-12 w-full items-center gap-3 rounded-xl border px-3 text-sm transition ${
              view === name
                ? 'border-violet-300/20 bg-gradient-to-r from-violet-500/20 to-violet-400/5 text-violet-100 shadow-[inset_0_1px_0_#ffffff0a,0_0_25px_#8b5cf60a]'
                : 'border-transparent text-slate-300 hover:bg-white/5'
            }`}
          >
            <Icon name={icon} />
            {name}
            {name === 'Rooms' && (
              <span className="ml-auto rounded-md bg-white/5 px-1.5 py-0.5 text-xs">
                {totalRooms}
              </span>
            )}
          </button>
        ))}
      </nav>

      <div className={`${glassSurface} mt-auto rounded-2xl p-4`}>
        <span className="mb-3 flex h-8 w-8 items-center justify-center rounded-lg bg-violet-400/10 text-violet-300">
          <Icon name="building" className="h-4 w-4" />
        </span>
        <p className="text-sm font-medium">A little more peace of mind.</p>
        <p className="mt-2 text-xs leading-5 text-slate-300">
          Your rooms, tenants &amp; rent.
          <br />
          All in one clear view.
        </p>
        <div className="mt-4 flex items-center gap-2 text-xs text-violet-200">
          <span className="h-1.5 w-1.5 rounded-full bg-violet-300 shadow-[0_0_8px_#c4b5fd]" />
          Made for better living
        </div>
      </div>

      <div className="mt-6 flex items-center gap-3 border-t border-white/10 px-1 pt-5">
        <span className="flex h-9 w-9 items-center justify-center rounded-full border border-violet-200/15 bg-violet-300/10 text-xs text-violet-100">
          AK
        </span>
        <div>
          <p className="text-sm font-medium">Alex Kumar</p>
          <p className="mt-0.5 text-xs text-slate-300">Property owner</p>
        </div>
      </div>
    </aside>
  );
}

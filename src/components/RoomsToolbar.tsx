import { Icon } from '@/components/Icon';
import { focusRing, glassSurface } from '@/styles/tokens';
import type { FilterName } from '@/types';

const FILTER_OPTIONS: FilterName[] = ['All rooms', 'Occupied', 'Vacant', 'Paid', 'Bill due'];

export function RoomsToolbar({
  search,
  filter,
  floor,
  onSearchChange,
  onFilterChange,
  onFloorChange,
}: {
  search: string;
  filter: FilterName;
  floor: string;
  onSearchChange: (value: string) => void;
  onFilterChange: (value: FilterName) => void;
  onFloorChange: (value: string) => void;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-center gap-3">
      <label
        className={`${glassSurface} flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-full px-4 md:max-w-[310px]`}
      >
        <Icon name="search" className="h-4 w-4 text-slate-300" />
        <input
          aria-label="Search rooms, tenants, phone, or occupation"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search room, tenant, phone…"
          className={`${focusRing} min-h-11 w-full min-w-0 rounded-lg bg-transparent text-sm placeholder:text-slate-300`}
        />
        {search ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => onSearchChange('')}
            className={`${focusRing} flex h-6 w-6 items-center justify-center rounded-full text-slate-300 hover:bg-white/10 hover:text-white`}
          >
            <Icon name="close" className="h-3.5 w-3.5" />
          </button>
        ) : (
          <span className="hidden rounded border border-white/15 px-1.5 text-xs text-slate-300 xl:block">
            ⌕
          </span>
        )}
      </label>

      <div
        className="order-3 flex w-full gap-2 overflow-x-auto pb-1 md:order-none md:w-auto"
        role="group"
        aria-label="Room filters"
      >
        {FILTER_OPTIONS.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={filter === name}
            onClick={() => onFilterChange(name)}
            className={`${focusRing} min-h-11 shrink-0 rounded-full border px-4 text-xs font-medium transition ${
              filter === name
                ? 'border-violet-300/30 bg-gradient-to-b from-violet-400/20 to-violet-500/10 text-violet-100 shadow-[inset_0_1px_0_#ffffff20,0_0_20px_#a78bfa12]'
                : 'border-white/10 bg-white/[0.025] text-slate-300 hover:bg-white/5'
            }`}
          >
            {name === 'Bill due' && (
              <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-rose-300" />
            )}
            {name === 'Paid' && (
              <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-emerald-300" />
            )}
            {name}
          </button>
        ))}
      </div>

      <select
        aria-label="Filter by floor"
        value={floor}
        onChange={(e) => onFloorChange(e.target.value)}
        className={`${glassSurface} ${focusRing} min-h-11 rounded-full px-4 text-xs text-slate-200 md:ml-auto`}
      >
        <option className="bg-slate-900" value="All floors">
          All floors
        </option>
        {[1, 2, 3].map((n) => (
          <option className="bg-slate-900" key={n} value={String(n)}>
            Floor {n}
          </option>
        ))}
      </select>
    </div>
  );
}

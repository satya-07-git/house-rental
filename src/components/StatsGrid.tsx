import { Icon } from '@/components/Icon';
import { focusRing, glassSurface } from '@/styles/tokens';
import type { FilterName, StatItem } from '@/types';

export function StatsGrid({
  stats,
  activeFilter,
  onSelectFilter,
}: {
  stats: StatItem[];
  activeFilter: FilterName;
  onSelectFilter: (filter: FilterName) => void;
}) {
  return (
    <section aria-label="Property statistics" className="mb-8 grid grid-cols-2 gap-3 xl:grid-cols-4">
      {stats.map((stat) => {
        const isActive = activeFilter === stat.filterKey;
        return (
          <button
            key={stat.title}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelectFilter(isActive ? 'All rooms' : stat.filterKey)}
            className={`${glassSurface} ${focusRing} flex min-w-0 items-center gap-3 rounded-[26px] p-4 text-left transition duration-300 hover:bg-white/10 motion-safe:hover:-translate-y-0.5 md:p-5 ${
              isActive ? 'border-violet-300/45 bg-white/[0.11]' : ''
            }`}
          >
            <span
              className={`hidden h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/20 sm:flex ${stat.color}`}
            >
              <Icon name={stat.icon} />
            </span>
            <div className="min-w-0">
              <div className="flex items-baseline gap-2.5">
                <span className="text-[32px] font-semibold leading-none tracking-tight">
                  {String(stat.value).padStart(2, '0')}
                </span>
                <span className="text-sm text-slate-200">{stat.title}</span>
              </div>
              <p className="mt-2 truncate text-xs text-slate-300">{stat.detail}</p>
            </div>
          </button>
        );
      })}
    </section>
  );
}

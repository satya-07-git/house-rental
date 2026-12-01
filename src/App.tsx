import { useEffect, useMemo, useState } from 'react';
import { AmbientBackdrop } from '@/components/AmbientBackdrop';
import { Header } from '@/components/Header';
import { Icon } from '@/components/Icon';
import { RoomCard } from '@/components/RoomCard';
import { RoomsToolbar } from '@/components/RoomsToolbar';
import { Sidebar } from '@/components/Sidebar';
import { StatsGrid } from '@/components/StatsGrid';
import { TenantModal } from '@/components/TenantModal';
import {
  STORAGE_KEY,
  createInitialRooms,
  createVacantRoom,
  exportRoomsCsv,
  formatMoney,
  loadRooms,
} from '@/data/rooms';
import { focusRing, glassSurface } from '@/styles/tokens';
import type { FilterName, Room, StatItem, ViewName } from '@/types';

const VIEW_HEADINGS: Record<ViewName, string> = {
  Overview: 'Your property, at a glance.',
  Rooms: 'Every room, in one place.',
  Tenants: 'The people who call it home.',
  Payments: 'A little clarity on rent.',
};

const MOBILE_VIEWS: ViewName[] = ['Overview', 'Rooms', 'Tenants', 'Payments'];

export default function App() {
  const [rooms, setRooms] = useState<Room[]>(loadRooms);
  const [filter, setFilter] = useState<FilterName>('All rooms');
  const [search, setSearch] = useState('');
  const [floor, setFloor] = useState('All floors');
  const [editingRoomNumber, setEditingRoomNumber] = useState<number | null>(null);
  const [view, setView] = useState<ViewName>('Overview');
  const [notice, setNotice] = useState('');
  const [motion, setMotion] = useState(true);

  const editingRoom = useMemo(
    () => rooms.find((r) => r.number === editingRoomNumber) ?? null,
    [rooms, editingRoomNumber],
  );

  const occupied = useMemo(() => rooms.filter((r) => Boolean(r.name)), [rooms]);
  const paid = useMemo(() => occupied.filter((r) => r.paid), [occupied]);
  const unpaid = useMemo(() => occupied.filter((r) => !r.paid), [occupied]);
  const collected = useMemo(() => paid.reduce((sum, r) => sum + r.rent, 0), [paid]);
  const expected = useMemo(() => occupied.reduce((sum, r) => sum + r.rent, 0), [occupied]);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rooms.filter((r) => {
      const matchesFilter =
        filter === 'All rooms' ||
        (filter === 'Occupied' && Boolean(r.name)) ||
        (filter === 'Vacant' && !r.name) ||
        (filter === 'Paid' && Boolean(r.name) && r.paid) ||
        (filter === 'Bill due' && Boolean(r.name) && !r.paid);

      const matchesFloor = floor === 'All floors' || Math.ceil(r.number / 6) === Number(floor);
      if (!matchesFilter || !matchesFloor) return false;
      if (!query) return true;

      const haystack = `${r.number} room ${r.number} ${r.name} ${r.phone} ${r.occupation} ${r.email}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [rooms, filter, floor, search]);

  function updateRooms(next: Room[]) {
    setRooms(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      setNotice('Browser storage is unavailable. Changes last for this session only.');
    }
  }

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  function navigate(name: ViewName) {
    setView(name);
    setSearch('');
    setFloor('All floors');
    setFilter(name === 'Payments' ? 'Bill due' : name === 'Tenants' ? 'Occupied' : 'All rooms');
  }

  function handleExport() {
    exportRoomsCsv(rooms);
    setNotice('Room report exported.');
  }

  function handleMarkAllPaid() {
    updateRooms(rooms.map((r) => (r.name ? { ...r, paid: true } : r)));
    setNotice('All occupied rooms marked as paid.');
  }

  function handleStartNewMonth() {
    updateRooms(rooms.map((r) => (r.name ? { ...r, paid: false } : r)));
    setNotice('Started a new billing cycle — all occupied rooms marked unpaid.');
  }

  function handleResetDemo() {
    updateRooms(createInitialRooms());
    setFilter('All rooms');
    setFloor('All floors');
    setSearch('');
    setNotice('Sample rooms restored.');
  }

  const stats: StatItem[] = [
    {
      title: 'Occupied',
      filterKey: 'Occupied',
      value: occupied.length,
      detail: `${Math.round((occupied.length / rooms.length) * 100)}% occupancy`,
      icon: 'people',
      color: 'text-violet-300 bg-violet-400/10 shadow-[0_0_22px_#a78bfa14]',
    },
    {
      title: 'Vacant',
      filterKey: 'Vacant',
      value: rooms.length - occupied.length,
      detail: 'Ready to move in',
      icon: 'home',
      color: 'text-cyan-200 bg-cyan-300/10 shadow-[0_0_22px_#67e8f912]',
    },
    {
      title: 'Paid',
      filterKey: 'Paid',
      value: paid.length,
      detail: `${formatMoney(collected)} collected`,
      icon: 'wallet',
      color: 'text-emerald-200 bg-emerald-300/10 shadow-[0_0_22px_#6ee7b714]',
    },
    {
      title: 'Unpaid',
      filterKey: 'Bill due',
      value: unpaid.length,
      detail: `${formatMoney(expected - collected)} pending`,
      icon: 'wallet',
      color: 'text-rose-200 bg-rose-300/10 shadow-[0_0_22px_#fda4af14]',
    },
  ];

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#071b22] font-sans text-[#f5f3ff] selection:bg-teal-500/50">
      <AmbientBackdrop motion={motion} />

      <Sidebar view={view} totalRooms={rooms.length} onNavigate={navigate} />

      <div className="relative lg:ml-[216px]">
        <Header
          view={view}
          motion={motion}
          collected={collected}
          expected={expected}
          unpaidCount={unpaid.length}
          onToggleMotion={() => setMotion((prev) => !prev)}
          onStartNewMonth={handleStartNewMonth}
          onMarkAllPaid={handleMarkAllPaid}
          onResetDemo={handleResetDemo}
        />

        <main className="mx-auto max-w-[1600px] px-5 pb-6 pt-8 md:px-8">
          <nav
            aria-label="Mobile navigation"
            className={`${glassSurface} mb-6 flex gap-1 overflow-x-auto rounded-full p-1.5 lg:hidden`}
          >
            {MOBILE_VIEWS.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => navigate(name)}
                aria-current={view === name ? 'page' : undefined}
                className={`${focusRing} min-h-11 flex-1 rounded-full px-3 text-sm ${
                  view === name
                    ? 'border border-white/25 bg-white/15 text-white shadow-[inset_0_1px_0_#ffffff40,0_4px_10px_#00000020]'
                    : 'text-slate-300'
                }`}
              >
                {name}
              </button>
            ))}
          </nav>

          <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="mb-2 flex items-center gap-2 text-xs font-medium text-violet-200">
                <span className="h-1 w-4 rounded-full bg-violet-300" />
                A SPACE FOR EVERYTHING
              </div>
              <h1 className="text-[30px] font-semibold tracking-[-1px]">{VIEW_HEADINGS[view]}</h1>
              <p className="mt-2 text-sm text-slate-300">Less managing. More peace of mind.</p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {view === 'Payments' && unpaid.length > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllPaid}
                  className={`${glassSurface} ${focusRing} flex min-h-11 items-center gap-2 rounded-xl border-emerald-300/25 bg-emerald-400/10 px-4 text-sm text-emerald-100 hover:bg-emerald-400/20`}
                >
                  <Icon name="check" className="h-4 w-4" />
                  Mark all paid
                </button>
              )}
              <button
                type="button"
                onClick={handleExport}
                className={`${glassSurface} ${focusRing} flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm hover:bg-white/10`}
              >
                <Icon name="download" className="h-4 w-4" />
                Export report
              </button>
            </div>
          </div>

          <StatsGrid stats={stats} activeFilter={filter} onSelectFilter={setFilter} />

          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h2 className="text-lg font-semibold">Your rooms</h2>
              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-300">
                {rooms.length} total
              </span>
            </div>
            <p className="text-xs text-slate-300">
              {new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
              <span className="mx-2 text-slate-500">·</span>Monthly overview
            </p>
          </div>

          <RoomsToolbar
            search={search}
            filter={filter}
            floor={floor}
            onSearchChange={setSearch}
            onFilterChange={setFilter}
            onFloorChange={setFloor}
          />

          <section
            aria-label="Rooms"
            className="grid grid-cols-1 gap-4 md:grid-cols-3 xl:grid-cols-4 min-[1440px]:grid-cols-6"
          >
            {visible.map((room, index) => (
              <RoomCard
                key={room.number}
                room={room}
                index={index}
                motion={motion}
                onEdit={() => setEditingRoomNumber(room.number)}
                onTogglePaid={() =>
                  updateRooms(
                    rooms.map((r) => (r.number === room.number ? { ...r, paid: !r.paid } : r)),
                  )
                }
              />
            ))}
          </section>

          {!visible.length && (
            <div className={`${glassSurface} rounded-3xl p-12 text-center`}>
              <Icon name="search" className="mx-auto mb-3 h-7 w-7 text-violet-300" />
              <h3 className="text-lg font-medium">No rooms found</h3>
              <p className="mt-2 text-sm text-slate-300">
                Try another name, room number, or filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setFilter('All rooms');
                  setFloor('All floors');
                }}
                className={`${focusRing} mt-4 min-h-11 rounded-full bg-violet-400/15 px-5 text-sm text-violet-200`}
              >
                Clear filters
              </button>
            </div>
          )}

          <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
            <span>
              Showing {visible.length} of {rooms.length} rooms
              <span className="mx-2 text-slate-500">·</span>Click a payment pill to update its
              status
            </span>
            <span className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-violet-300" />A little order. A lot of
              ease.
            </span>
          </footer>
        </main>
      </div>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className={`${glassSurface} fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-2xl bg-slate-900/95 px-5 py-4 text-sm shadow-xl`}
        >
          {notice}
        </div>
      )}

      {editingRoom && (
        <TenantModal
          room={editingRoom}
          onClose={() => setEditingRoomNumber(null)}
          onSave={(updated) => {
            updateRooms(rooms.map((r) => (r.number === updated.number ? updated : r)));
            setEditingRoomNumber(null);
            setNotice(`Room ${updated.number} saved.`);
          }}
          onVacate={(roomNumber) => {
            updateRooms(
              rooms.map((r) => (r.number === roomNumber ? createVacantRoom(r) : r)),
            );
            setEditingRoomNumber(null);
            setNotice(`Room ${roomNumber} marked vacant.`);
          }}
        />
      )}
    </div>
  );
}

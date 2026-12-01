import type { Room } from '@/types';

export const STORAGE_KEY = 'rentease-rooms-v1';

const DEFAULT_NAMES = [
  'Aarav Sharma',
  'Priya Patel',
  'Rohan Mehta',
  '',
  'Ananya Singh',
  'Vikram Rao',
  'Sneha Gupta',
  'Arjun Reddy',
  '',
  'Ishaan Verma',
  'Diya Kapoor',
  'Aditya Joshi',
  '',
  'Neha Desai',
  'Rahul Nair',
  'Kavya Shah',
  '',
  'Karan Malhotra',
];

export const defaultRentForIndex = (index: number) => (index % 3 === 0 ? 8500 : 8000);

export function createInitialRooms(): Room[] {
  return DEFAULT_NAMES.map((name, i) => ({
    number: i + 1,
    name,
    paid: ![2, 5, 9, 14].includes(i),
    rent: defaultRentForIndex(i),
    phone: '',
    id: '',
    occupation: '',
    date: '',
    emergency: '',
    email: '',
    notes: '',
  }));
}

export function loadRooms(): Room[] {
  const defaults = createInitialRooms();
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return defaults;
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed) || parsed.length === 0) return defaults;
    return parsed.map((room, i) => ({
      ...defaults[i % defaults.length],
      ...room,
      number: i + 1,
      name: typeof room?.name === 'string' ? room.name : '',
      paid: Boolean(room?.paid),
      rent: Number(room?.rent) > 0 ? Number(room.rent) : defaultRentForIndex(i),
    }));
  } catch {
    return defaults;
  }
}

export function createVacantRoom(room: Room): Room {
  return {
    number: room.number,
    name: '',
    paid: true,
    rent: room.rent > 0 ? room.rent : defaultRentForIndex(room.number - 1),
    phone: '',
    id: '',
    occupation: '',
    date: '',
    emergency: '',
    email: '',
    notes: '',
  };
}

export function formatMoney(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function getTenancyDuration(moveInDate: string): string | null {
  if (!moveInDate) return null;
  const start = new Date(`${moveInDate}T00:00:00`);
  if (Number.isNaN(start.getTime())) return null;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (start > today) return 'Starts soon';

  let years = 0;
  let months = 0;
  const cursor = new Date(start);

  while (true) {
    const next = new Date(cursor);
    next.setFullYear(next.getFullYear() + 1);
    if (next > today) break;
    years += 1;
    cursor.setFullYear(cursor.getFullYear() + 1);
  }

  while (true) {
    const next = new Date(cursor);
    next.setMonth(next.getMonth() + 1);
    if (next > today) break;
    months += 1;
    cursor.setMonth(cursor.getMonth() + 1);
  }

  const days = Math.floor((today.getTime() - cursor.getTime()) / 86_400_000);
  const parts: string[] = [];
  if (years > 0) parts.push(`${years} yr${years > 1 ? 's' : ''}`);
  if (months > 0) parts.push(`${months} mo`);
  if (parts.length === 0) {
    return days === 0 ? 'Moved in today' : `${days} day${days > 1 ? 's' : ''}`;
  }
  return parts.join(' ');
}

function escapeCsvCell(value: string | number): string {
  const str = String(value).replace(/"/g, '""');
  return `"${str}"`;
}

export function exportRoomsCsv(rooms: Room[]): void {
  const header = 'Room,Floor,Tenant,Phone,Occupation,Rent,Status,Move-in Date';
  const rows = rooms.map((r) => {
    const floor = Math.ceil(r.number / 6);
    const status = r.name ? (r.paid ? 'Paid' : 'Unpaid') : 'Vacant';
    return [
      r.number,
      floor,
      escapeCsvCell(r.name),
      escapeCsvCell(r.phone),
      escapeCsvCell(r.occupation),
      r.rent,
      status,
      escapeCsvCell(r.date),
    ].join(',');
  });

  const csv = [header, ...rows].join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'rentease-rooms.csv';
  link.click();
  URL.revokeObjectURL(url);
}

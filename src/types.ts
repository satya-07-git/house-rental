export type Room = {
  number: number;
  name: string;
  paid: boolean;
  rent: number;
  phone: string;
  id: string;
  occupation: string;
  date: string;
  emergency: string;
  email: string;
  notes: string;
};

export type ViewName = 'Overview' | 'Rooms' | 'Tenants' | 'Payments';

export type FilterName = 'All rooms' | 'Occupied' | 'Vacant' | 'Paid' | 'Bill due';

export type IconName =
  | 'grid'
  | 'home'
  | 'people'
  | 'wallet'
  | 'search'
  | 'plus'
  | 'arrow'
  | 'check'
  | 'close'
  | 'download'
  | 'building'
  | 'chevron'
  | 'trash'
  | 'refresh';

export type StatItem = {
  title: string;
  filterKey: FilterName;
  value: number;
  detail: string;
  icon: IconName;
  color: string;
};

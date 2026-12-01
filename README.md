# RentEase – Rental Home Manager

A responsive glassmorphism dashboard built with React, TypeScript, Tailwind CSS v4, and Vite to manage tenants, vacancies, and monthly rent across **18 rooms** (3 floors).

## Features

- **18-Room Dashboard** — Visual grid showing occupancy, tenant info, tenancy duration, and payment status across Floors 1–3
- **Tenant Management Modal** — Add or update Name, Phone, Aadhar/ID, Occupation, Move-in Date, Monthly Rent (₹), Emergency Contact, Email, Payment Status, and Notes, or vacate a room with confirmation
- **One-Click Rent Tracking** — Toggle **Paid / Unpaid** status directly from any room card or inside the modal, plus bulk actions for starting a new billing cycle or marking all due rooms paid
- **Live Statistics & Filtering** — Real-time counts for Occupied, Vacant, Paid, and Unpaid rooms with collected/pending totals, floor filter, status pills, and search across room number, tenant name, phone, occupation, and email
- **CSV Export & Persistence** — Export the room roster to `rentease-rooms.csv` and persist changes automatically in browser `localStorage`
- **Accessible & Motion-Safe** — Keyboard focus trapping in modals, `aria-pressed` / `aria-current` states, and an **Ambient motion** toggle

## Getting Started

```bash
npm install
npm run dev
```

To typecheck and create a production build:

```bash
npm run build
```

## Project Structure

```text
rental-manager/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── public/
│   └── favicon.png
└── src/
    ├── App.tsx
    ├── index.css
    ├── main.tsx
    ├── types.ts
    ├── data/
    │   └── rooms.ts
    ├── styles/
    │   └── tokens.ts
    └── components/
        ├── AmbientBackdrop.tsx
        ├── Header.tsx
        ├── Icon.tsx
        ├── RoomCard.tsx
        ├── RoomsToolbar.tsx
        ├── Sidebar.tsx
        ├── StatsGrid.tsx
        └── TenantModal.tsx
```

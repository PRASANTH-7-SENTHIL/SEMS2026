# SEMS2026 - Smart Employee Management System

Enterprise-grade workforce management platform featuring multi-role dashboards for HR Managers, Team Leads, and Employees.

## Features
- **Multi-Role Scoped Access**: Dedicated dashboards for HR Admin (`/hr_dashboard`), Team Lead (`/team_lead_dashboard`), and Employee (`/employee_dashboard`).
- **Multi-HR Team Isolation**: Dynamic team rosters, employee counts, and audit logs filtered per HR creator.
- **Sprint Task Workflows**: Create, assign, track progress, and review tasks in real-time.
- **Deletion Audit Trail**: Automated logging of all deleted accounts and teams in `database/actions.log`.
- **Glassmorphic UI**: Ultra-responsive dark mode interface with WebGPU 3D graphics canvas and mobile navigation drawer.

## Tech Stack
- **Frontend**: Next.js 16 (Turbopack), React 19, TypeScript, Tailwind CSS, Lucide Icons, Recharts, Three.js (@react-three/fiber).
- **Backend**: Node.js, Express.js REST API (`http://localhost:5000`), JWT Cookie & Bearer Token Authentication, Bcrypt password hashing.
- **Database**: MySQL (`mysql2/promise`) with zero-downtime live in-memory mock store failover.

## Getting Started

Run dev server (starts Express API & Next.js frontend concurrently):
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

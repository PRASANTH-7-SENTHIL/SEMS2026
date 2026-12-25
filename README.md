# SEMS — Smart Employee Management System

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)](https://www.mysql.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel&logoColor=white)](https://vercel.com/)

A full-stack, multi-tenant **HRIS & Workforce Management Platform** built with **Next.js 16**, **Express 5**, and **MySQL** (with automatic local JSON store fallback for offline development). Designed around **strict tenant isolation**, **role-based access control (RBAC)**, and **single-project Vercel deployment** via an embedded serverless Express bridge.

---

## Project Workflow & Visual Architecture

### 1. Real-Time Project Workflow & Role-Based Dashboards
![SEMS Real-Time Project Workflow](docs/images/sems-realtime-workflow.jpg)

*Overview of the 5 independent HR organizations (`HR0001`–`HR0005`), their Team Leads and Employees, role-specific dashboards, and end-to-end real-time workflow.*

### 2. Project Workflow & RBAC Architecture
![SEMS Project Workflow and Architecture](docs/images/sems-workflow-architecture.jpg)

*Detailed breakdown of tenant-isolated HR → Team Lead → Employee hierarchies enforced by strict Role-Based Access Control (RBAC).*

### 3. Multi-Tenant Organization Hierarchy
![SEMS Organization Hierarchy](docs/images/sems-org-hierarchy.png)

*Structural data-isolation tree showing how each HR organization owns its own Team Leads and Employees without cross-tenant visibility.*

---

## Key Features

### Multi-Tenant Architecture & RBAC
- **5 Permanent HR Tenants (`HR0001`–`HR0005`):** Seeded from environment variables via an idempotent script (`npm run seed:hrs`). Every HR organization is strictly isolated by `hr_id` — no HR can view, edit, or delete another tenant's data.
- **Email-Only Authentication:** All three portals (**HR Admin**, **Team Lead**, **Employee**) authenticate strictly via registered email ID + bcrypt-hashed password, issuing **HTTP-only JWT cookies**.
- **Public Registration Disabled:** Accounts are provisioned exclusively inside the organization hierarchy (`HR → Team Lead → Employee`).
- **Ownership Middleware Chain:** Protected endpoints run `authenticateJWT` → `authorizeRole(...)` → `enforceOwnership`, verifying active account status against the database on every request and rejecting cross-tenant spoofing with `403 Forbidden`.

### Role Workspaces

| Role | Route | Capabilities |
| :--- | :--- | :--- |
| **Public Portal** | `/frontend` | Live company telemetry, departments/teams overview, WebGPU 3D hero (`ThreeCanvas`), and **Direct Client Inquiry** form. |
| **HR Admin** | `/hr_dashboard` (`/hr1_dashboard`–`/hr5_dashboard`) | Manage Departments, Teams, and Team Leads (`TL0001`); monitor employees, tasks, and attendance; publish **targeted Announcements** (Overall broadcast, Specific TL, All TLs, or All Employees) with optional photo/file attachments; review **Direct Inquiries** from clients. |
| **Team Lead** | `/team_lead_dashboard` | Create Employees (`EMP0001`) with designation (automatically linked to the TL's `team_id` & `hr_id`); reset employee passwords; permanently delete accounts (with exact-name confirmation modal); assign Sprint Tasks; review submitted work & attachments; approve/reject Leave Requests (showing **monthly & total leave taken**); live **Attendance Logs**, **Team Chat**, and **Announcements**. |
| **Employee** | `/employee_dashboard` | View assigned tasks, update progress, post comments, and upload **photo/document attachments** (Cloudinary with local fallback); submit **Leave Requests** (routed to their creating Team Lead) and track **Leave Taken This Month**; toggle **Active / Inactive** on **My Attendance** (days without clicking Active are flagged as `LEAVE DAY`); **Team Chat** and **News & Alerts**. |

---

## Example Test Login

Use the **HR Admin** tab on `/frontend/login` (email-only login):

| Role | Email ID | Password |
| :--- | :--- | :--- |
| **HR Admin** | `hr2@gmail.com` | `@hr20000` |

> From the HR Admin dashboard, you can create Departments, Teams, and Team Lead accounts — and Team Leads can then create Employee accounts under their own team.

---

## Architecture Overview

```text
Browser (Next.js 16 App Router)
  ├── /frontend               Public portal + WebGPU hero + Direct Inquiry
  ├── /frontend/login         3-role email-only login (HR / Team Lead / Employee)
  ├── /hr_dashboard           HR tenant dashboard (hr1..hr5 aliases)
  ├── /team_lead_dashboard    Team Lead workspace
  └── /employee_dashboard     Employee workspace
          │
          ▼  (same-origin /api/* with HTTP-only JWT cookies)
src/app/api/[...route]/route.ts   (Node.js Serverless Bridge)
          │
          ▼
backend/app.js  ──►  Express 5 Routers + RBAC Middleware
  ├── /api/auth/*             Login (email-only), /me, /logout
  ├── /api/public/*           Public live telemetry counts
  ├── /api/hr/*               Tenant-scoped HR APIs
  ├── /api/tl/*               Team-scoped Team Lead APIs
  ├── /api/employee/*         Employee-scoped APIs
  ├── /api/notifications/*    Targeted notifications
  ├── /api/inquiries/*        Public submit + HR management
  └── /api/*                  Unified compat routes (teams, leads, tasks, leaves, attendance, chat, announcements)
          │
          ▼
backend/config/db.js
  ├── Primary:  MySQL 8 (mysql2/promise pool, transactions, atomic ID sequences)
  └── Fallback: Local JSON store (database/sems-store.json, or /tmp on Vercel)
```

---

## Tech Stack

- **Frontend:** Next.js 16 (App Router, Turbopack), React 19, TypeScript 5, Tailwind CSS v4, Lucide Icons, Recharts, Three.js / React Three Fiber (WebGPU + TSL)
- **Backend:** Node.js, Express 5, `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `cors`
- **Database:** MySQL 8 (`mysql2/promise`) with transactional ID generation (`TL0001`, `EMP0001`, `PRJ0001`)
- **Storage:** Cloudinary (photo & document uploads for task submissions and announcements) with local `public/uploads/` fallback
- **Deployment:** Vercel (single-project frontend + serverless `/api/[...route]` bridge)

---

## Project Structure

```text
SEMS2026/
├── backend/
│   ├── app.js                     # Express 5 application (shared by local server & Vercel)
│   ├── server.js                  # Standalone local server entry point (:5000)
│   ├── config/
│   │   ├── db.js                  # MySQL pool, transactions, sequences & JSON fallback
│   │   └── cloudinary.js          # Cloudinary upload helper
│   ├── middleware/
│   │   └── authMiddleware.js      # authenticateJWT -> authorizeRole -> enforceOwnership
│   └── routes/
│       ├── authRoutes.js          # Email-only login portals, /me, /logout
│       ├── hrRoutes.js            # HR tenant endpoints
│       ├── tlRoutes.js            # Team Lead endpoints
│       ├── employeeRoutes.js      # Employee endpoints
│       ├── notificationRoutes.js  # Scoped notifications
│       ├── publicRoutes.js        # Public aggregate stats
│       └── legacyCompatRoutes.js  # Dashboard API routes (tasks, leaves, attendance, chat, announcements, inquiries)
├── database/
│   ├── schema.sql                 # Normalized MySQL schema (10 tables + id_sequences)
│   └── seed-hrs.js                # Idempotent HR account seeder (env-driven)
├── src/
│   ├── app/
│   │   ├── api/[...route]/route.ts # Vercel Node.js serverless bridge to Express
│   │   ├── frontend/              # Public landing portal & email-only login
│   │   ├── hr_dashboard/          # HR Admin dashboard (plus hr1..hr5 aliases)
│   │   ├── team_lead_dashboard/   # Team Lead dashboard
│   │   └── employee_dashboard/    # Employee dashboard
│   ├── components/common/
│   │   └── ThreeCanvas.tsx        # WebGPU 3D canvas hero
│   └── lib/
│       └── api.ts                 # Typed fetch helper
├── .env.example                   # Environment variable template
└── next.config.ts                 # Turbopack root & serverExternalPackages config
```

---

## Getting Started (Local Development)

### 1. Prerequisites
- **Node.js** 20+
- **MySQL** 8+ *(optional locally — if MySQL is unavailable, the backend automatically uses `database/sems-store.json`)*

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your values:
```bash
cp .env.example .env.local
```

Key variables:
- `JWT_SECRET` — Strong random string (minimum 16 characters; 32+ recommended)
- `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE`
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- `HR1_*` through `HR5_*` (`ID`, `NAME`, `EMAIL`, `PASSWORD`)

### 4. Initialize MySQL Database *(when using MySQL)*
```bash
mysql -u root -p < database/schema.sql
npm run seed:hrs
```

### 5. Run Locally
```bash
# Starts Next.js frontend (http://localhost:3000) and Express API (http://localhost:5000)
npm run dev
```

Or run only Next.js (which also serves `/api/*` via the built-in serverless bridge):
```bash
npx next dev --port 3000
```

---

## Deploying to Vercel (All-in-One)

This repository is pre-configured to deploy **both the frontend and API** inside a single Vercel project via `src/app/api/[...route]/route.ts`.

1. Push the repository to GitHub and import it into **Vercel**.
2. Add your environment variables under **Project Settings → Environment Variables**:
   - **Secret:** `JWT_SECRET`, `MYSQL_PASSWORD`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `HR1_PASSWORD`–`HR5_PASSWORD`
   - **Config:** `COOKIE_SECURE=true`, `FRONTEND_ORIGIN`, `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_DATABASE`, `CLOUDINARY_CLOUD_NAME`, `HR1_ID`/`NAME`/`EMAIL`–`HR5_ID`/`NAME`/`EMAIL`
3. Deploy — Vercel will automatically build Next.js and expose all `/api/*` routes.

> **Production Persistence:** Connect a cloud MySQL database (e.g., Aiven, Clever Cloud, or AWS RDS) for permanent storage. Without MySQL, the fallback writes to `/tmp/sems-store.json`, which is ephemeral on serverless cold starts.

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Run Next.js dev server and Express backend concurrently |
| `npm run backend` | Run only the standalone Express API on port `5000` |
| `npm run seed:hrs` | Idempotently seed the 5 permanent HR accounts into MySQL from `.env.local` |
| `npm run build` | Build Next.js production bundle & run TypeScript checks |
| `npm run start` | Start production Next.js + Express servers |
| `npm run lint` | Run ESLint |

---

## Security Practices
- Passwords hashed with **bcrypt** (`bcryptjs`); plain-text passwords are never stored or returned.
- Session tokens stored in **HTTP-only JWT cookies** with `SameSite=Lax` and `Secure` in production.
- Secrets and permanent HR seed credentials live strictly in environment variables (`.env*` is gitignored).
- All tenant-scoped queries filter strictly by authenticated database records (`hr_id`, `team_id`, `team_lead_id`, `employee_id`).

---

## License

Private / Proprietary — **Innovtrix SEMS2026**.

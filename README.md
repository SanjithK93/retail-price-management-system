# Pricing Feed Management System

A web app to upload, search, and manage retail store pricing data via CSV files.

## Tech Stack

- **Frontend** — React
- **Backend** — Node.js + Express
- **Database** — SQLite (`pricing.db`)

## Getting Started

### Backend

```bash
cd backend
npm install
node index.js
```

Runs on `http://localhost:4000`

### Frontend

```bash
cd frontend
npm install
npm start
```

Runs on `http://localhost:3000`

> The `pricing.db` file is already included in the `backend/` folder. No database setup needed.

## Login

| Username | Password   | Role        |
| -------- | ---------- | ----------- |
| admin    | admin123   | Admin       |
| analyst1 | analyst123 | Analyst     |
| store001 | store123   | Store Staff |
| store002 | store123   | Store Staff |

## Roles & Permissions

| Action          | Admin | Analyst |     Store Staff     |
| --------------- | :---: | :-----: | :-----------------: |
| Upload CSV      |  ✅   |   ✅    | ✅ (own store only) |
| Search & filter |  ✅   |   ✅    |         ❌          |
| Edit records    |  ✅   |   ✅    |         ❌          |
| Delete records  |  ✅   |   ❌    |         ❌          |
| Manage users    |  ✅   |   ❌    |         ❌          |

## CSV Format

The uploaded file must have these exact columns:

```
Store ID, SKU, Product Name, Price, Date
```

## API Endpoints

| Method | Endpoint     | Access             |
| ------ | ------------ | ------------------ |
| POST   | /auth/login  | Public             |
| POST   | /auth/logout | Any logged-in user |
| GET    | /prices      | Admin, Analyst     |
| POST   | /upload      | All roles          |
| PUT    | /prices/:id  | Admin, Analyst     |
| DELETE | /prices/:id  | Admin only         |
| GET    | /users       | Admin only         |
| POST   | /users       | Admin only         |
| DELETE | /users/:id   | Admin only         |

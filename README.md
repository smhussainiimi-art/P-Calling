# Plivio

Node.js/Express backend and React/Vite frontend for Plivo call routing, team management, webhook handling, virtual number provisioning, and live call monitoring.

## 1. Install The Project

### Backend

1. Install backend dependencies:

```bash
npm install
```

2. Create a backend env file:

```bash
copy .env.example .env
```

3. Update `.env` with your real values:
   - `AUTH_ID`
   - `AUTH_TOKEN`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `PUBLIC_BASE_URL`
   - `N8N_WEBHOOK_URL`
   - `LEADCONNECTOR_WEBHOOK_URL`

4. In Supabase SQL Editor, run the schema from `supabase-schema.sql`.

### Frontend

1. Move into the frontend app:

```bash
cd frontend
```

2. Install frontend dependencies:

```bash
npm install
```

3. Create a frontend env file:

```bash
copy .env.example .env
```

4. Update `frontend/.env` if needed:
   - `VITE_API_BASE_URL`
   - `VITE_SOCKET_URL`

## 2. Run The Project

### Start the backend

From the project root:

```bash
npm run dev
```

The backend runs by default at `http://localhost:3000`.

### Start the frontend

From the `frontend` folder:

```bash
npm run dev
```

The frontend will start on the Vite development server and connect to the backend using the values from `frontend/.env`.

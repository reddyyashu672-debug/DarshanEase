# DarshanEase

DarshanEase is a full-stack MERN (MongoDB, Express, React, Node.js) temple darshan booking and pilgrimage management platform with role-based access for devotees, temple organizers, and administrators.

## Tech Stack

- **Frontend (`client/`):** React 19, Vite 8, React Router DOM 7, Axios, Bootstrap 5, Bootstrap Icons, Framer Motion, Leaflet, Three.js / React Three Fiber, jsPDF, QRCode
- **Backend (`server/`):** Node.js, Express 5, Mongoose 9, JWT (`jsonwebtoken`), `bcryptjs`, `express-validator`, `express-rate-limit`, Multer, Razorpay
- **Database:** MongoDB / MongoDB Atlas

---

## Project Structure

```text
DarshanEase/
├── client/          # React + Vite frontend
├── server/          # Express + Mongoose REST API
└── render.yaml      # Render deployment configuration for backend
```

---

## Prerequisites

- **Node.js** v18+
- **npm** v9+
- **MongoDB** (local MongoDB instance or a MongoDB Atlas connection string)

---

## Environment Variables

### 1. Backend (`server/.env`)

Copy `server/.env.example` to `server/.env` and fill in your values:

| Variable | Required | Description |
|---|---|---|
| `PORT` | No (default `5000`) | Port for the Express server |
| `NODE_ENV` | No (default `development`) | `development`, `production`, or `test` |
| `MONGO_URI` | **Yes** | MongoDB connection string |
| `JWT_SECRET` | **Yes** | Secret key for signing JWTs |
| `JWT_EXPIRES_IN` | No (default `7d`) | Token expiry duration |
| `CLIENT_URL` | No (default `http://localhost:5173`) | Allowed frontend origin(s) for CORS |
| `MAX_FILE_SIZE_MB` | No (default `5`) | Max upload size in MB |
| `ADMIN_NAME` | For `seed:admin` | Initial admin display name |
| `ADMIN_EMAIL` | For `seed:admin` | Initial admin email |
| `ADMIN_PASSWORD` | For `seed:admin` | Initial admin password (min 8 chars) |
| `RAZORPAY_MODE` | Optional | `test` mode flag for Razorpay |
| `RAZORPAY_KEY_ID` | Optional | Razorpay test key ID |
| `RAZORPAY_KEY_SECRET` | Optional | Razorpay test key secret |
| `RAZORPAY_WEBHOOK_SECRET` | Optional | Razorpay webhook secret |
| `OPENROUTER_API_KEY` | Optional | API key for the DarshanEase AI Assistant |
| `OPENROUTER_MODEL` | Optional | Primary OpenRouter model ID |
| `OPENROUTER_FALLBACK_MODEL` | Optional | Fallback OpenRouter model ID |
| `OPENROUTER_MAX_TOKENS` | Optional | Max response tokens (capped at `1500`) |
| `CLOUDINARY_CLOUD_NAME` | Optional | Cloudinary cloud name (if omitted, images persist in MongoDB) |
| `CLOUDINARY_API_KEY` | Optional | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Optional | Cloudinary API secret |

### 2. Frontend (`client/.env`)

Copy `client/.env.example` to `client/.env`:

```env
VITE_API_BASE_URL=http://localhost:5000/api
VITE_UPLOADS_BASE_URL=http://localhost:5000
```

---

## Running Locally

### 1. Setup & Start Backend

```bash
cd server
cp .env.example .env
npm install

# Seed initial admin and temple data
npm run seed:admin
npm run seed:temples
npm run seed:global
npm run seed:sacred
npm run seed:free

# Start backend server (http://localhost:5000)
npm run dev
```

### 2. Setup & Start Frontend

Open a second terminal:

```bash
cd client
cp .env.example .env
npm install

# Start Vite dev server (http://localhost:5173)
npm run dev
```

### 3. Build & Lint Frontend

```bash
cd client
npm run lint
npm run build
```

---

## Deployment

- **Backend:** Configured via `render.yaml` (`rootDir: server`, health check `/api/health`). Set `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`, and any optional payment/AI keys in your host's environment variables.
- **Frontend:** Configured via `client/vercel.json`. Set `VITE_API_BASE_URL` and `VITE_UPLOADS_BASE_URL` in Vercel (and update the rewrite destinations in `client/vercel.json` if pointing to your own backend URL).

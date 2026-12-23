# SustainSwap SwiftMart

A full-stack sustainable fashion & circular-economy e-commerce platform connecting **Customers**, **Sellers**, **Industries**, **Delivery Riders**, and **Admins/Managers**.

---

## Architecture & Tech Stack

* **Frontend (`Frontend/`):** React 19, Vite, Redux Toolkit (`redux-persist`), React Router v7, Tailwind CSS v4, Zod + React Hook Form
* **Backend (`Backend/`):** Node.js, Express, MongoDB (Mongoose), Upstash Redis (REST), Socket.IO, Passport (Google OAuth 2.0), Stripe Checkout & Webhooks, Cloudinary, Swagger/OpenAPI
* **Testing:** Jest, Supertest, React Testing Library (**258 automated tests**: 141 backend + 117 frontend)

---

## Key Engineering Highlights

* **Multi-Role RBAC:** Dedicated portals and JWT-authenticated routes for **User**, **Seller**, **Industry**, **Rider**, **Manager**, and **Admin**.
* **Distributed Caching & Invalidation:** Upstash Redis read-through caching (`X-Cache: HIT/MISS`) with normalized cache keys and automatic prefix-based invalidation on mutations.
* **Payment & Concurrency Safety:** Stripe Checkout + Webhook & `/stripe/confirm` flows using atomic MongoDB updates (`findOneAndUpdate` / `updateOne`) to prevent `VersionError` race conditions.
* **Security Hardening:** HTTP-only JWT cookies, CSRF protection, Express rate limiting, security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `HSTS`), and Google OAuth 2.0.
* **Performance & UX:** Route-level `React.lazy()` code splitting (~48% reduction in main JS bundle size), MongoDB compound indexes across core queries, cold-start wake-up banner (`/api/v1/health`), and graceful `SIGTERM`/`SIGINT` shutdown.
* **API Documentation:** Interactive Swagger UI served at `/api-docs`.

---

## Local Setup

### 1. Backend (`Backend/`)
```bash
cd Backend
npm install
# Configure .env (MONGODB_URL, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD, etc.)
npm run dev
```
Runs on `http://localhost:8000` (Swagger docs at `http://localhost:8000/api-docs`).

### 2. Frontend (`Frontend/`)
```bash
cd Frontend
npm install
npm run dev
```
Runs on `http://localhost:5173` (proxying `/api` to `http://localhost:8000`).

---

## Running Tests

```bash
# Backend (141 tests)
cd Backend && npm test

# Frontend (117 tests)
cd Frontend && npm test
```

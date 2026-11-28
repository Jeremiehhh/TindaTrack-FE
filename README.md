# TindaTrack Frontend

React web app for **TindaTrack**, a Sari-Sari Store Inventory and Sales System. It is the frontend for the [TindaTrack backend](https://github.com/Jeremiehhh/TindaTrack) (NestJS + TypeORM + MySQL), and every screen reads and writes real data through the backend's REST API.

## Features

| Page | What it does | API used |
|---|---|---|
| **Login** | Log in as Owner or Cashier; the JWT is saved and sent with every request | `POST /auth/login`, `GET /auth/profile` |
| **Dashboard** | Today's sales, unpaid utang, low stock, and today's sales list | `GET /sales`, `/products`, `/utang`, `/customers` |
| **New sale** | Tap products into a cart, choose Cash or Utang, and record the sale with a receipt | `POST /sales` |
| **Products** | Search and filter low stock; the Owner can add, edit, restock, and delete | `GET/POST/PATCH/DELETE /products` |
| **Customers** | Search, add, and edit customers, and view each one's utang history | `/customers`, `/customers/:id/utang` |
| **Sales** | Sales history by date and payment type, sale details, and void (Owner) | `GET /sales`, `/sales/:id`, `DELETE /sales/:id` |
| **Utang** | Balances, overdue badges, record payments, and send SMS reminders | `GET/PATCH /utang`, `POST /utang/:id/reminders` |
| **Reports** *(Owner)* | Daily and monthly totals, a sales-per-day chart, and top products | `GET /reports/daily`, `/reports/monthly` |
| **Users** *(Owner)* | Create, edit, and delete Owner and Cashier accounts | `POST /auth/register`, `/users` |

**Role-based UI:** Cashiers don't see Owner-only pages or buttons. The backend still enforces every rule, returning 401 or 403 if a request isn't allowed.

## Tech Stack

- React 19 + TypeScript
- Vite
- React Router
- Plain CSS with design tokens (no UI library)
- Native `fetch` API client

## Running It Locally

### Requirements

- Node.js 20 or newer
- The **TindaTrack backend running**, by default at `http://localhost:3000/api/v1`. See the backend README to start it and seed the demo accounts.

### Steps

1. Install the dependencies:

   ```bash
   npm install
   ```

2. Create your `.env` file:

   ```bash
   cp .env.example .env
   ```

   If your backend runs somewhere else, change `VITE_API_URL` in `.env`.

3. Start the app:

   ```bash
   npm run dev
   ```

4. Open **http://localhost:5173** and log in with an account from the backend. The seeded demo accounts are `owner` and `cashier`, and their passwords are the `SEED_*` values in the backend's `.env`.

## How It Connects to the Backend

- `src/api/client.ts` is a small `fetch` wrapper. It adds the `Authorization: Bearer <token>` header to every request.
- When the backend returns an error, the client reads its standard format, `{ message, errors[] }`, and the app shows that text in forms and pop-up messages.
- A **401** response logs the user out automatically and sends them back to the login page.
- The JWT is kept in `localStorage`, so you stay logged in after a page refresh. It is checked again with `GET /auth/profile` when the page loads.

## Project Structure

```
src/
  api/          API client and response types
  auth/         login state, protected routes
  components/   layout, dialogs, toasts, chart, icons
  lib/          formatting (peso, PH time) and the useApi hook
  pages/        one file per screen
  styles/       CSS (design tokens, layout, pages, POS, reports)
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Type-check and build for production |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run the linter |

# DecodeLabs Eats — Project 4: Frontend & Backend Integration

A full-stack food delivery web app built for the "Frontend & Backend Integration" milestone: browse restaurants, view menus, add to cart, sign up / log in, and place real orders — all through a REST API using `fetch()` and `async/await`.

## Stack
- **Backend:** Node.js core `http` module only for the server/router/static files (`http-helpers.js`) — no Express, no CORS package. A plain JSON-file data store (`store.js`) instead of a database engine. A hand-rolled ~60-line HS256 JWT implementation (`jwt.js`) built on Node's core `crypto` module instead of the `jsonwebtoken` package.
- **Frontend:** Vanilla HTML/CSS/JS (no framework/build step), hash-based SPA router, `fetch()` + `async/await` throughout

**One npm dependency, total: `bcryptjs`** (for password hashing — writing a secure password hash function from scratch isn't worth the risk). `npm fund` returns nothing.

## Project structure
```
foodapp/
├── backend/
│   ├── server.js         # hand-rolled HTTP server + all REST routes
│   ├── http-helpers.js    # router, JSON body parsing, CORS headers, static file serving
│   ├── jwt.js              # minimal HS256 sign/verify using Node's crypto module
│   ├── store.js            # JSON-file "database" + seed data (6 restaurants, ~20 dishes)
│   ├── package.json
│   └── data/                 # db.json lives here (auto-created on first run)
└── frontend/
    ├── index.html
    ├── styles.css        # design system (Fraunces/Space Grotesk/JetBrains Mono)
    ├── api.js            # fetch() wrapper — every network call goes through here
    └── app.js            # SPA router, views, cart & auth state
```

## Running it

```bash
cd backend
npm install
npm start
```

The server starts on **http://localhost:4000** and also serves the frontend directly (Express serves `frontend/` as static files), so just open that URL in your browser — no separate frontend server needed.

The JSON data file is created and seeded automatically on first run (`backend/data/db.json`).

## API Reference

| Method | Route | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | – | Health check |
| POST | `/api/auth/signup` | – | Create account → `{ token, user }` |
| POST | `/api/auth/login` | – | Log in → `{ token, user }` |
| GET | `/api/auth/me` | ✅ | Current user from token |
| GET | `/api/restaurants?cuisine=&q=` | – | List/filter/search restaurants |
| GET | `/api/restaurants/:id` | – | Restaurant + its menu |
| POST | `/api/orders` | ✅ | Place an order `{ restaurant_id, items: [{menu_item_id, quantity}] }` |
| GET | `/api/orders` | ✅ | Current user's order history |
| GET | `/api/orders/:id` | ✅ | Single order detail |

Auth routes use `Authorization: Bearer <token>`.

## What this demonstrates (per the brief)
- **Send requests from frontend to backend** — every restaurant list, menu, login, and order goes through `fetch()` in `api.js`.
- **Display dynamic data on UI** — restaurant grid, menu items, cart totals, and order history are all rendered from live API responses, not hardcoded HTML.
- **Handle basic errors and responses** — failed logins, duplicate emails, invalid tokens, and empty carts all surface as on-screen toasts/errors instead of silent failures.
- **RESTful principles** — nouns-based routes (`/restaurants`, `/orders`), correct verbs (GET/POST), stateless JWT auth on every protected request.

## Notes
- Passwords are hashed with bcrypt; sessions use JWT (7-day expiry) stored in `localStorage`.
- Cart state persists in `localStorage` so it survives a page refresh.
- To reset the data, stop the server and delete `backend/data/db.json`, then restart.

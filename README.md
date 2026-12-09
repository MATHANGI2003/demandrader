# Demandrader

Demandrader helps restaurants, hotels, resorts, caterers, franchise teams, and NGOs track ingredients, record service demand, and reduce avoidable food waste.

## Requirements

- Node.js 22 LTS
- A MongoDB database (MongoDB Atlas works)

## Setup

1. Install the root development tools:

   ```sh
   npm install
   ```

2. Install client dependencies:

   ```powershell
   cd client
   npm install
   ```

3. Install backend dependencies and configure its environment:

   ```powershell
   cd ..
   cd server
   npm install
   Copy-Item .env.example .env
   ```

   Set your MongoDB connection string in `server/.env`. The API defaults to port `5000`.

   ```env
   PORT=5000
   MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-host>/<database>?retryWrites=true&w=majority
   CLIENT_ORIGIN=http://localhost:5173
   ```

   Keep `server/.env` private; environment files are excluded from Git. If a database password has been shared, rotate it in MongoDB Atlas before putting it in `server/.env`.

4. To run only the backend from `server/`:

   ```sh
   npm start
   ```

   For development, run `npm run dev` instead.

5. To run only the frontend from `client/` (with the API already running), run:

   ```powershell
   cd ..\client
   npm run dev
   ```

6. To start both the frontend and API, return to the project root and run this when port `5000` is free:

   ```sh
   cd ..
   npm run dev
   ```

Open [http://localhost:5173](http://localhost:5173). The frontend proxies `/api` requests to the Express API at [http://localhost:5000](http://localhost:5000).

For production, build the frontend from the project root with `npm run build` (or from `client/` with `npm run build`), configure the API environment variables in `server/.env`, and deploy the generated `client/dist` directory with a static host. The API runs separately from the Vite development server.

## API

- `GET /api/health` — API and database connection status
- `GET /api/overview` — workspace summary
- `GET|POST /api/inventory` — list and add ingredients
- `PATCH|DELETE /api/inventory/:id` — update or remove an ingredient
- `GET|POST /api/demand` — list and record service demand
- `GET|POST /api/waste` — list and record waste (decrements inventory transactionally)
- `GET /api/recommendations` — 30-day demand-based preparation estimates

Waste logging uses MongoDB transactions, so use a MongoDB replica set deployment such as Atlas.

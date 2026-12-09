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

   The backend prints `Demandrader API running successfully` after connecting to MongoDB, followed by its local URL. For development, run `npm run dev` instead.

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

### Deploy the backend to Vercel

1. Import the repository in Vercel and set the project **Root Directory** to `server`.
2. Add `MONGODB_URI` in the Vercel project environment variables. Set `CLIENT_ORIGIN` to the deployed frontend's origin if it differs from the local default.
3. Deploy. Visit the deployment URL for a JSON success message, or `/api/health` to verify the API and MongoDB connection.

The backend's `server/vercel.json` routes requests to the Express API. MongoDB must be available to the deployment; waste logging also requires a MongoDB replica set such as Atlas.

### Deploy the frontend to Vercel

1. Create a separate Vercel project for this repository and set its **Root Directory** to `client`.
2. Deploy with the configured build command (`npm run build`) and output directory (`dist`).
3. The client's `vercel.json` proxies `/api/*` requests to `https://demandrader.vercel.app`, so the frontend can use the deployed backend without changing its configuration.

The frontend and backend are separate Vercel deployments and will have separate URLs unless you configure a custom domain. Locally, Vite continues to proxy API requests to `http://localhost:5000`.

## API

- `GET /api/health` — API and database connection status
- `GET /api/overview` — workspace summary
- `GET|POST /api/inventory` — list and add ingredients
- `PATCH|DELETE /api/inventory/:id` — update or remove an ingredient
- `GET|POST /api/demand` — list and record service demand
- `GET|POST /api/waste` — list and record waste (decrements inventory transactionally)
- `GET /api/recommendations` — 30-day demand-based preparation estimates

Waste logging uses MongoDB transactions, so use a MongoDB replica set deployment such as Atlas.

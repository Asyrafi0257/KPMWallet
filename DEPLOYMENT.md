# Deploy KPMWallet for shared access

The web client and API can serve multiple signed-in users at the same time. They must point to the same remotely reachable MySQL database; running the Vite development server or API on one person's computer only shares access on that network and is not a public deployment.

## Services to deploy

1. Deploy `backend` as a Node.js service and set the variables shown in `backend/.env.example`.
2. Provision a managed MySQL database, create the `kpmwallet` schema, and import or migrate the existing application tables and data. Keep `DB_SYNCHRONIZE=false` in production. TypeORM schema synchronization is only enabled for local development by default.
3. Deploy `kpmwallet-web/admin-web` as a static site. Set `VITE_API_URL` to the public HTTPS API URL at build time, then run `npm run build`.
4. Set `WEB_ORIGIN` on the API to the exact public web origin (no trailing slash). For multiple approved web origins, separate them with commas.
5. Use HTTPS for both services. Keep database credentials in the hosting provider's secret settings, restrict database network access to the API service, and configure automated database backups.

## Local setup

Copy `backend/.env.example` to `backend/.env` and set the local database values. Copy `kpmwallet-web/admin-web/.env.example` to `kpmwallet-web/admin-web/.env.local` and set `VITE_API_URL=http://localhost:3000`. Start MySQL, then run the API and web client using their package scripts.

The API uses a bounded MySQL connection pool (`DB_POOL_SIZE`, default 10). Sale creation already uses database transactions and row locks when decrementing stock. Opening a shift also locks the vendor row while checking for an existing open shift, so simultaneous requests for the same vendor cannot create duplicate open shifts. Expected capacity still depends on the hosting plan and database size; increase the pool only after checking the database's connection limit.

## Before public launch

The repository does not include a full production schema dump. Apply `backend/migrations/20261202_vendor_items.sql` and `backend/migrations/20261204_item_sub_category.sql` to an existing MySQL database before deploying with `DB_SYNCHRONIZE=false`. Prepare any other tables from the entities or an existing database export. Do not enable synchronization against production data. Take a backup before importing or changing a database.

The item ownership change adds a nullable `vendor_id` to `items`. New and imported items are assigned to the signed-in vendor. Existing rows with no owner are intentionally hidden from vendor item lists; assign each legacy row to its intended vendor before launch rather than making all vendors share the old inventory.


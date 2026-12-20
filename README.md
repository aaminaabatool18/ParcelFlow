# ParcelFlow — Cloud-Based Parcel Tracking & Management System

## Features
- Administrator-only login (no public signup).
- Parcel registration with sender and receiver names/phone numbers.
- Unique parcel tracking numbers.
- Tracking search and delivery history.
- Delivery status and branch/location updates.
- Dashboard delivery statistics.
- MongoDB persistence, Docker Compose and automated API tests.

## First-time Docker setup (Windows PowerShell)

1. Open PowerShell in this project folder.
2. Create your private environment file:

   ```powershell
   Copy-Item .env.example .env
   notepad .env
   ```

3. Set `ADMIN_EMAIL`, choose a strong `ADMIN_PASSWORD` (at least 12 characters), and replace `JWT_SECRET` with a random secret. To generate one in PowerShell:

   ```powershell
   [byte[]]$bytes = 1..48 | ForEach-Object { Get-Random -Maximum 256 }
   [Convert]::ToBase64String($bytes)
   ```

   Copy the generated value into `JWT_SECRET` in `.env`. Never commit or share `.env`.

4. Build and start the services:

   ```powershell
   docker compose up -d --build
   docker compose ps
   ```

5. Open `http://localhost:8080`. Sign in with the administrator email and password from `.env`.

The frontend Nginx server proxies `/api` requests to the backend container. This avoids hardcoding `localhost` in browser JavaScript and also works when the application is hosted remotely.

## Existing MongoDB data

The Compose MongoDB data is stored in the named Docker volume `parcel_data`. Rebuilding containers does not delete it. Do not run `docker compose down -v` unless you intentionally want to delete the database volume.

## Run automated tests locally

From the `backend` folder:

```powershell
npm install
npm test
```

The test suite uses a separate database named `ParcelTrackingTestDB`. It drops only that test database before each test.

## Security notes
- Passwords are hashed with bcrypt before being stored in MongoDB.
- The backend issues signed JWTs with an eight-hour expiry.
- All `/api` endpoints except health check and administrator login require a valid bearer token.
- The administrator email/password and JWT signing secret are supplied through environment variables.
- There is intentionally no public signup endpoint or signup page.
- Use HTTPS and a strong unique administrator password when deploying publicly.

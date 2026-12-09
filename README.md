# LifeLink Backend API

LifeLink is a modular REST API for blood donor discovery, emergency requests, hospitals, blood banks, notifications, and administration. It is an independent Express/MongoDB backend; it does not import or modify the React frontend.

## Technology

- Node.js 20+ (tested with Node 26), Express 5, JavaScript ES modules
- MongoDB and Mongoose
- bcryptjs password hashing and JWT authentication
- dotenv, cors, helmet, express-rate-limit
- Multer, Streamifier, Cloudinary for optional profile-image uploads
- Jest, Supertest, and mongodb-memory-server
- Docker and Docker Compose

## Structure

```text
blood_backend/
├── config/                 # Environment, database, Cloudinary configuration
├── controllers/            # HTTP handlers
├── middleware/             # Authentication, roles, validation, errors, uploads
├── models/                 # Mongoose schemas
├── routes/                 # REST route groups
├── services/               # Donor matching, requests, notifications, images
├── utils/                  # Responses, errors, token, compatibility, query helpers
├── tests/                  # Jest/Supertest integration tests
├── scripts/createAdmin.js  # Secure one-time admin creation
├── app.js
├── server.js
├── .env                    # Local secrets/configuration; ignored by Git
└── .env.example            # Safe template
```

## Requirements and installation

Install Node.js 20 or newer. MongoDB must be reachable for normal API startup. Cloudinary is not needed to start the backend or use non-image endpoints.

In PowerShell, from the `blood_backend` directory:

```powershell
npm install
```

Edit `.env` and set at least `MONGO_URI` and a private `JWT_SECRET` before starting the API:

```powershell
npm run dev
```

The API listens on `http://localhost:5000`. Check `GET /api/health` for server and database status. Startup validates required values before opening the HTTP port. A missing `MONGO_URI` or missing/short `JWT_SECRET` produces an explicit terminal error; Cloudinary values are checked only when an image upload is requested.

## Environment variables

| Variable | Required | Purpose |
|---|---:|---|
| `PORT` | No | API port; defaults to `5000` |
| `NODE_ENV` | No | `development` or `production` |
| `MONGO_URI` | Yes to start | MongoDB development connection string |
| `MONGO_TEST_URI` | No | Separate test database URI; tests use an isolated in-memory MongoDB if blank |
| `JWT_SECRET` | Yes to start | Private signing secret, at least 32 characters |
| `JWT_EXPIRES_IN` | No | JWT lifetime, for example `15m` |
| `CLIENT_URL` | No | Allowed CORS origin(s), comma-separated if needed |
| `CLOUDINARY_CLOUD_NAME` | Only for image upload | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Only for image upload | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Only for image upload | Cloudinary API secret |
| `DONOR_MIN_AGE` | No | Demo eligibility lower age bound; defaults to `18` |
| `DONOR_MAX_AGE` | No | Demo eligibility upper age bound; defaults to `65` |
| `DONOR_MIN_WEIGHT_KG` | No | Demo minimum weight; defaults to `50` |
| `DONATION_DEFERRAL_DAYS` | No | Demo interval after a donation; defaults to `90` |

### Obtain and enter credentials

1. **MongoDB Atlas (`MONGO_URI`)**: sign in at [MongoDB Atlas](https://cloud.mongodb.com/), create a cluster, create a database user under **Database Access**, and allow your development machine's IP under **Network Access**. Select **Connect → Drivers → Node.js** and copy the connection string into `MONGO_URI`. Replace Atlas's username, password, and database placeholders with the values you created. Do not paste the URI into source code or share it.
2. **Test database (`MONGO_TEST_URI`)**: leave it empty to use a temporary in-memory test database, or provide a separate MongoDB URI whose database name is dedicated to testing (for example, `lifelink_test`). Tests refuse to connect when this resolves to the same host and database as `MONGO_URI`; test setup clears collections in the test database.
3. **JWT secret (`JWT_SECRET`)**: generate a private random value locally in PowerShell:
   ```powershell
   node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
   ```
   Put the output only in `.env`. Never commit or share it.
4. **Cloudinary (`CLOUDINARY_*`)**: sign in at [Cloudinary Console](https://console.cloudinary.com/). Find the cloud name and API key/secret on the Console dashboard or under **Settings → API Keys**. Copy them into `.env` only when you want image uploads. Do not share the API secret. All non-image APIs work while these values are blank.
5. **CORS (`CLIENT_URL`)**: set the exact origin of the frontend when needed, such as `http://localhost:5173` or `http://127.0.0.1:5173`. Multiple origins can be comma-separated. CORS configuration does not connect the frontend to this backend.

For a deployed frontend, deploy this API to a public HTTPS host as well. In the frontend's Vercel project settings, set `VITE_API_URL` to the backend's public URL ending in `/api` (for example, `https://your-api-host.example/api`), then redeploy the frontend. Set `CLIENT_URL` in the backend deployment to the frontend's exact origin, such as `https://blood-donation-management-frontend.vercel.app`. A deployed site cannot call an API at `localhost` or `127.0.0.1`; those addresses refer to each visitor's own device, and CORS cannot make them publicly reachable.

### Deploy the API to Render

The repository-root `render.yaml` defines the API service. Create a Render Blueprint from the repository, then set `MONGO_URI` in the service environment to your MongoDB connection string. Render generates `JWT_SECRET` and sets `CLIENT_URL` to the deployed Vercel frontend. After the API deploys, copy its HTTPS URL and set `VITE_API_URL` in Vercel to `<API-URL>/api`, then redeploy the frontend.

`.env` is ignored by `.gitignore`. `.env.example` contains descriptive placeholders only; it is not a source of real credentials.

### Create the first administrator

Public registration cannot create Admin accounts. After setting `MONGO_URI` and `JWT_SECRET`, run:

```powershell
npm run create-admin
```

Enter the administrator name, email, and phone when prompted. The password prompt is hidden. Admin passwords are hashed with bcrypt before storage.

## Authentication and response format

Register and log in using JSON. Successful authentication returns a JWT. Send it on protected requests:

```http
Authorization: Bearer <token>
```

Example registration:

```json
{
  "fullName": "Asha Kumar",
  "email": "asha@example.com",
  "phone": "+91 98765 43210",
  "password": "UseYourOwnPass123",
  "role": "Donor",
  "city": "Coimbatore"
}
```

Example success response:

```json
{
  "success": true,
  "message": "Account registered successfully.",
  "data": {
    "user": { "_id": "...", "fullName": "Asha Kumar", "email": "asha@example.com", "role": "Donor" },
    "token": "..."
  }
}
```

Passwords and password hashes are never serialized. JWT payloads contain only the user ID and a token version; logout and password changes invalidate existing tokens. Common error responses use `{ "success": false, "message": "...", "details": [] }` with appropriate HTTP statuses (400, 401, 403, 404, 409, 413, 415, 422, 429, 500).

## API endpoints

All endpoints are under `/api`. “Auth” means a valid Bearer token is required. Role-gated routes additionally require the named role; organization operations require verification where noted.

### Health and authentication

| Method | Path | Access |
|---|---|---|
| GET | `/health` | Public |
| POST | `/auth/register` | Public; cannot create Admin |
| POST | `/auth/login` | Public |
| GET | `/auth/me` | Auth |
| PUT | `/auth/change-password` | Auth |
| POST | `/auth/logout` | Auth |

### Users and donors

| Method | Path | Access |
|---|---|---|
| GET | `/users/profile` | Auth |
| PUT | `/users/profile` | Auth |
| POST | `/users/profile-image` | Auth; multipart field `image`; Cloudinary required only for this operation |
| POST | `/donors/profile` | Donor |
| GET | `/donors/profile` | Donor |
| PUT | `/donors/profile` | Donor |
| PATCH | `/donors/availability` | Donor; JSON `{ "available": true }` |
| GET | `/donors/search` | Public; filters `bloodGroup`, `recipientBloodGroup`, `city`/`location`, `availability`, `eligible`, `page`, `limit` |
| GET | `/donors/history` | Donor |
| GET | `/donors/dashboard` | Donor |
| GET | `/donors/requests` | Donor |

Example donor profile:

```json
{
  "bloodGroup": "O+",
  "age": 28,
  "gender": "Prefer not to say",
  "weightKg": 65,
  "city": "Coimbatore",
  "address": "Area or locality",
  "emergencyContact": "+91 98765 43210"
}
```

Donor eligibility uses configurable age, weight, and last-donation interval rules. These are screening rules for the application only; they do not determine medical eligibility. A qualified medical professional must decide whether donation is appropriate.

### Blood requests and tracking

| Method | Path | Access |
|---|---|---|
| POST | `/requests` | Patient/Requester; verified Hospital |
| GET | `/requests` | Auth; scoped to the current user/organization, or all for Admin |
| GET | `/requests/my-requests` | Auth; scoped |
| GET | `/requests/urgent` | Auth; critical requests in the user's scope |
| GET | `/requests/:id` | Auth and request access check |
| PUT | `/requests/:id` | Request owner, verified Hospital, or Admin; searching requests only |
| PATCH | `/requests/:id/status` | Verified Hospital or Admin |
| PATCH | `/requests/:id/cancel` | Request owner, verified Hospital, or Admin |
| POST | `/requests/:id/accept` | Donor; matched, available, eligible and compatible donor only |
| POST | `/requests/:id/decline` | Donor; matched donor only |
| GET | `/requests/:id/track` | Auth and request access check |

Example emergency request:

```json
{
  "patientName": "Patient Example",
  "bloodGroup": "O+",
  "units": 2,
  "hospitalName": "City Care Hospital",
  "location": "Coimbatore",
  "contactNumber": "+91 98765 43210",
  "priority": "Critical",
  "requiredAt": "2026-12-09T08:00:00.000Z",
  "additionalInformation": "Additional details"
}
```

Hospital-created requests take hospital name, city, and contact details from the verified hospital profile. Request IDs are generated by the backend. A donor acceptance changes status to `Donor accepted`, not `Completed`; completion is a separate authorized status change and records donations. Tracking history records request submission, donor matching, donor responses, progress, and completion timestamps. SMS, email, and push delivery are not implemented; notifications are stored in the database only.

Blood group search uses red-cell donor compatibility rules. It is a software matching aid only: clinicians must confirm suitability and perform crossmatching before transfusion.

### Hospitals and blood banks

| Method | Path | Access |
|---|---|---|
| POST | `/hospitals/register` | Hospital; creates Pending profile |
| GET | `/hospitals/profile` | Hospital |
| PUT | `/hospitals/profile` | Hospital |
| GET | `/hospitals/dashboard` | Verified Hospital |
| GET | `/hospitals/requests` | Verified Hospital |
| POST | `/bloodbanks/register` | Blood Bank; creates Pending profile |
| GET | `/bloodbanks/profile` | Blood Bank |
| PUT | `/bloodbanks/profile` | Blood Bank |
| POST | `/bloodbanks/inventory` | Verified Blood Bank; JSON `{ "bloodGroup": "O+", "units": 10 }` adds stock |
| GET | `/bloodbanks/inventory` | Verified Blood Bank |
| PUT | `/bloodbanks/inventory/:id` | Verified Blood Bank; JSON `{ "units": 8 }` sets stock |
| DELETE | `/bloodbanks/inventory/:id` | Verified Blood Bank |
| GET | `/bloodbanks/inventory/search` | Public; filters `bloodGroup`, `city`/`location`, `page`, `limit` |

Inventory quantities must be non-negative whole numbers. Inventory changes and removals are recorded in stock history.

### Notifications

| Method | Path | Access |
|---|---|---|
| GET | `/notifications` | Auth; current user's notifications |
| GET | `/notifications/unread` | Auth |
| PATCH | `/notifications/:id/read` | Auth; own notification |
| PATCH | `/notifications/read-all` | Auth |
| DELETE | `/notifications/:id` | Auth; own notification |

### Admin

All routes in this group require an Admin JWT.

| Method | Path |
|---|---|
| GET | `/admin/dashboard` |
| GET | `/admin/analytics` |
| GET | `/admin/users` (`search`, `role`, `status`, `page`, `limit`) |
| GET | `/admin/users/:id` |
| PATCH | `/admin/users/:id/status` (`{ "status": "Blocked" }` or `Active`) |
| GET | `/admin/donors` |
| GET | `/admin/hospitals` |
| PATCH | `/admin/hospitals/:id/verify` (`Verified` or `Rejected`) |
| GET | `/admin/bloodbanks` |
| PATCH | `/admin/bloodbanks/:id/verify` (`Verified` or `Rejected`) |
| GET | `/admin/requests` |
| GET | `/admin/donations` |

Pagination responses include `meta: { page, limit, total, pages }`.

## Tests

Run:

```powershell
npm test
npm run test:integration
```

Tests use `MONGO_TEST_URI` when configured. Its database name must include `test`, and tests reject it if it names the same database as `MONGO_URI`. If it is blank, `mongodb-memory-server` provides an isolated temporary database. The test setup never falls back to `MONGO_URI` and clears only test collections between cases.

## Docker

Docker and Docker Compose are optional. The Compose file starts MongoDB and the API as separate services and persists local Mongo data in the `lifelink_mongo_data` volume. Set a private `JWT_SECRET` in `.env` before starting. Set `MONGO_URI` to the Compose Mongo service URI `mongodb://mongo:27017/lifelink` when running both services; use the Atlas URI for a non-container local API instead.

```powershell
docker compose build
docker compose up -d
docker compose logs -f backend
docker compose down
```

`docker compose down -v` also removes the persistent MongoDB volume; use it only if you intend to delete that local database.

## Common issues

- **Missing config on startup**: fill `MONGO_URI` and `JWT_SECRET` in `blood_backend/.env`. The API refuses to listen without them.
- **MongoDB server selection timeout**: confirm the URI, Atlas database user's credentials, IP access list, network connectivity, and database name.
- **CORS rejected**: set `CLIENT_URL` to the frontend's exact origin, including scheme and port. For local Vite development, include the `localhost` or `127.0.0.1` origin used in the browser.
- **Image upload returns 503**: configure all three Cloudinary variables. Other endpoints remain available without Cloudinary.
- **Tests point at development data**: the test command refuses identical test/development database identities. Leave `MONGO_TEST_URI` blank for an isolated in-memory database or provide a dedicated test database.
- **Docker Compose cannot expand `MONGO_URI`**: set it to `mongodb://mongo:27017/lifelink` in `.env` when using the bundled Mongo service.
- **Port in use**: change `PORT` in `.env` for a local process or update the Compose port mapping.

# CampusFlow — ERP Based Integrated Student Management System

A centralized academic management platform for admissions, attendance, fee collection, academic results and institutional reporting.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Components | Radix UI, Lucide React, Framer Motion |
| Data visualization | Recharts |
| State management | TanStack Query |
| Data tables | TanStack Table |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcryptjs |
| Validation | Zod |
| Reporting | PDFKit, json2csv |

## Prerequisites

- Node.js 22 LTS
- npm 10 or later
- MongoDB 7.0 or later
- Git

## Project Structure

```text
erp/
├── .gitignore
├── README.md
├── server/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── config/
│       ├── models/
│       ├── controllers/
│       ├── middleware/
│       ├── routes/
│       ├── validators/
│       ├── utils/
│       ├── seed/
│       ├── app.js
│       └── server.js
└── client/
    ├── .env.example
    ├── package.json
    └── src/
        ├── components/
        │   ├── ui/
        │   ├── layout/
        │   └── charts/
        ├── features/
        │   ├── auth/
        │   ├── students/
        │   ├── attendance/
        │   ├── fees/
        │   ├── results/
        │   ├── analytics/
        │   └── reports/
        ├── hooks/
        ├── lib/
        ├── pages/
        ├── routes/
        └── store/
```

## Backend Setup

From the project root, run the following commands.

```bash
cd server
npm install
cp .env.example .env
```

Generate independent secrets for access tokens, refresh tokens and development demo accounts.

```bash
node --input-type=module -e '
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const path = ".env";
let content = readFileSync(path, "utf8");

for (const key of [
  "JWT_ACCESS_SECRET",
  "JWT_REFRESH_SECRET",
  "SEED_PASSWORD"
]) {
  const value = randomBytes(key === "SEED_PASSWORD" ? 15 : 64).toString("base64url");
  content = content.replace(new RegExp(`^${key}=$`, "m"), `${key}=${value}`);
}

writeFileSync(path, content, { mode: 0o600 });
'
```

Restrict environment file permissions on macOS and Linux.

```bash
chmod 600 .env
```

Configure `MONGODB_URI` in `server/.env` if using a remote MongoDB instance.

The default development database is `campusflow_dev`.

## MongoDB Setup

### Local MongoDB with Docker

```bash
docker run \
  --name campusflow-mongodb \
  --publish 127.0.0.1:27017:27017 \
  --volume campusflow-data:/data/db \
  --detach \
  mongo:7.0.16
```

Start an existing container with the following command.

```bash
docker start campusflow-mongodb
```

### MongoDB Atlas

Create a dedicated development database and database user.

Set `MONGODB_URI` in `server/.env` to the Atlas connection string, including the development database name.

Configure network access for the application host.

## Development Database Commands

Run these commands from `erp/server`.

### Validate configuration

```bash
npm run config:check
```

### Verify database connectivity and indexes

```bash
npm run db:check
```

### Seed development data

```bash
npm run seed
```

The seed command creates the following records.

| Entity | Quantity |
|---|---:|
| Administrator | 1 |
| Faculty accounts | 3 |
| Student accounts | 40 |
| Courses | 3 |
| Subjects | 18 |
| Fee structures | 6 |
| Attendance history | 3 months |
| Fee payments | Variable |
| Academic results | Variable |

The seed command prints the generated demo credentials when it finishes.

Development accounts share the password configured in `SEED_PASSWORD`.

### Demo accounts

| Role | Email |
|---|---|
| Admin | admin@campusflow.test |
| Faculty | ananya.sharma@campusflow.test |
| Faculty | rohan.mehta@campusflow.test |
| Faculty | priya.nair@campusflow.test |
| Student | student001@campusflow.test |
| Student | student002@campusflow.test |
| Student | student003@campusflow.test |

Student email addresses continue through `student040@campusflow.test`.

### Rebuild development data

```bash
npm run seed:reset
```

This command deletes all documents belonging to the application's registered models in the configured development database before reseeding.

The seed scripts refuse to run in production, against databases without a `_dev` or `_test` suffix, or when seeding is disabled.

Regular seeding refuses to modify a populated database.

## Backend Development Server

Run the API after installing dependencies, configuring the environment and starting MongoDB.

```bash
cd server
npm run dev
```

API base URL

```text
http://localhost:5000/api/v1
```

Health endpoint

```text
http://localhost:5000/api/v1/health
```

Browser-based authentication requests must send an Origin from `CLIENT_ORIGINS`.
For local cURL requests to login, refresh or logout, include `-H 'Origin: http://localhost:5173'`.

Run `npm run db:indexes` before deploying to production. The payment balance index prevents concurrent payments from using the same starting balance.

## Frontend Setup

With the API running, install the client dependencies and start Vite.

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

Demo account chips are available in Vite development mode. Set `VITE_DEMO_PASSWORD` only in your local client environment to autofill the password printed by the server seed script.

Frontend URL

```text
http://localhost:5173
```

## Production Build

### Backend

```bash
cd server
npm ci --omit=dev
npm run db:indexes
npm start
```

### Frontend

```bash
cd client
npm ci
npm run build
```

Serve the generated `client/dist` directory through a web server configured for SPA history fallback. Proxy `/api/v1` to the API or set `VITE_API_URL` to the API base URL before building.

Commit the generated package lockfiles to version control after installing dependencies.

## Environment Variables

### Server

| Variable | Purpose |
|---|---|
| NODE_ENV | Application environment |
| PORT | HTTP server port |
| MONGODB_URI | MongoDB connection string |
| CLIENT_ORIGINS | Comma-separated frontend origin whitelist |
| JWT_ACCESS_SECRET | Access-token signing secret |
| JWT_REFRESH_SECRET | Refresh-token signing secret |
| JWT_ACCESS_EXPIRES_IN | Access-token lifetime |
| JWT_REFRESH_EXPIRES_IN | Refresh-token lifetime |
| COOKIE_SECURE | HTTPS-only refresh cookies |
| COOKIE_SAME_SITE | Cookie same-site policy |
| COOKIE_DOMAIN | Optional cookie domain |
| TRUST_PROXY | Number of trusted reverse proxies |
| AUTH_RATE_LIMIT_WINDOW_MS | Authentication rate-limit window |
| AUTH_RATE_LIMIT_MAX | Authentication request limit |
| BCRYPT_ROUNDS | Password hashing cost |
| INSTITUTE_NAME | Institute name on reports |
| INSTITUTE_ADDRESS | Institute address on reports |
| INSTITUTE_EMAIL | Institute contact email |
| INSTITUTE_PHONE | Institute contact number |
| CURRENCY | Currency code |
| TIMEZONE | Campus time zone |
| SEED_ENABLED | Development seed permission |
| SEED_PASSWORD | Development demo password |
| SEED_RANDOM | Reproducible seed data generator input |

### Client

| Variable | Purpose |
|---|---|
| VITE_API_URL | REST API base URL |
| VITE_APP_NAME | Application display name |
| VITE_CAMPUS_TIMEZONE | Campus time zone for attendance date selection |

## Roles and Permissions

| Capability | Admin | Faculty | Student |
|---|:---:|:---:|:---:|
| Manage users | Yes | No | No |
| Manage admissions | Yes | No | No |
| Manage courses | Yes | No | No |
| View students | All | Assigned | Own |
| Mark attendance | Yes | Assigned | No |
| View attendance | All | Assigned | Own |
| Manage fees | Yes | No | No |
| View fees | All | No | Own |
| Enter grades | Yes | Assigned | No |
| View grades | All | Assigned | Own |
| Download reports | All | Assigned | Own |
| View analytics | All | Assigned | Own |

## Academic Rules

### Assessment

| Assessment | Maximum marks |
|---|---:|
| Internal | 30 |
| External | 70 |
| Total | 100 |

### Grading

| Total marks | Grade | Grade points |
|---|---|---:|
| 90–100 | O | 10 |
| 80–89.99 | A+ | 9 |
| 70–79.99 | A | 8 |
| 60–69.99 | B+ | 7 |
| 50–59.99 | B | 6 |
| 45–49.99 | C | 5 |
| 40–44.99 | P | 4 |
| Below 40 | F | 0 |

Passing requires at least 40 total marks.

SGPA and CGPA use credit-weighted grade points.

```text
CGPA = Sum of (Grade Point × Subject Credits) / Sum of Subject Credits
```

### Attendance

Present and late entries count toward attendance percentage.

```text
Attendance Percentage = ((Present + Late) / Total Classes) × 100
```

Attendance dates are normalized to UTC midnight using the campus calendar date.

### Financial Records

Monetary amounts are stored as integer minor currency units.

For INR, ₹1 equals 100 paise.

Fee structures define the amount payable for a course and semester.

Fee payment records represent individual transactions. A positive payment can be partial or complete. Pending and overdue dues are derived from the structure, payment history and due date.

## Security

- Passwords are hashed using bcrypt with a cost of 12.
- Access and refresh tokens use separate signing secrets.
- Refresh-token sessions store token hashes.
- Sensitive authentication fields are excluded from normal queries.
- Authentication routes use rate limiting.
- Frontend origins are explicitly whitelisted.
- Production refresh cookies require HTTPS.
- Development seeding is disabled in production.
- Database indexes enforce unique academic and financial records.
- Application environment files must remain outside version control.

## Production Configuration

Set the following values in the production environment.

```dotenv
NODE_ENV=production
COOKIE_SECURE=true
SEED_ENABLED=false
```

Use independently generated production secrets.

Configure the correct HTTPS frontend origins, database credentials, proxy settings and institutional information.

Use a database account with only the permissions required by the application.

Run database index creation as a deployment step.

```bash
npm run db:indexes
```

## Integration and deployment

See [integration checks, exact run commands and known limitations](INTEGRATION.md).

## Implementation Phases

- [x] Phase 1 — Backend configuration, database models and seed data
- [x] Phase 2 — REST APIs, authentication, authorization and reporting
- [x] Phase 3 — Frontend foundation, visual system and authentication
- [x] Phase 4 — Role-specific dashboards
- [x] Phase 5 — Students, admissions, faculty and courses
- [x] Phase 6 — Attendance and fees
- [x] Phase 7 — Results and reports
- [x] Phase 8 — Integration and final verification

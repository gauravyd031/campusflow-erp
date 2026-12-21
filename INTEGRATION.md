# CampusFlow integration checklist

## Run locally

Requirements are Node.js 22.12 or newer in the 22.x line, npm 10 or newer, and MongoDB 7 or newer. In a shell at the repository root, run the following once for a clean installation.

```bash
docker run --name campusflow-mongodb --publish 127.0.0.1:27017:27017 --volume campusflow-data:/data/db --detach mongo:7.0.16
npm --prefix server ci
npm --prefix client ci
test -f server/.env || cp server/.env.example server/.env
test -f client/.env || cp client/.env.example client/.env
node --input-type=module <<'NODE'
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const file = "server/.env";
let content = readFileSync(file, "utf8");
for (const key of ["JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET", "SEED_PASSWORD"]) {
  const pattern = new RegExp(`^${key}=$`, "m");
  const bytes = key === "SEED_PASSWORD" ? 18 : 64;
  content = content.replace(pattern, `${key}=${randomBytes(bytes).toString("base64url")}`);
}
writeFileSync(file, content, { mode: 0o600 });
NODE
chmod 600 server/.env
npm --prefix server run config:check
npm --prefix server run db:check
npm --prefix server run seed
```

If the Docker container already exists, start it with `docker start campusflow-mongodb`. If MongoDB already runs locally, use the existing server and verify the development database name in `server/.env`. Regular seeding requires an empty database. Reuse the existing demo accounts on subsequent runs.

Start the services in separate terminals from the repository root.

```bash
npm --prefix server run dev
```

```bash
npm --prefix client run dev
```

Open [CampusFlow](http://localhost:5173/). The demo usernames appear under the login form. Use the seed password printed in the terminal. To enable password autofill, set `VITE_DEMO_PASSWORD` in the local client environment and restart Vite.

## Verification commands

```bash
npm --prefix server test
npm --prefix client run build
curl --fail http://127.0.0.1:5000/api/v1/health
```

- [x] Administrator access to admissions, students, catalog, user accounts, payments, grades and reports.
- [x] Faculty access to assigned teaching records and denial of financial endpoints.
- [x] Student access to their own attendance, fees, published results and reports.
- [x] Seeded MongoDB connection, unique indexes, date filters, CSV output and PDF marksheets.
- [x] Browser login, refresh after reload, route guards, command palette and logout.
- [x] Admission creation, approval and editing, class attendance, payment receipts and grade publication.
- [x] Production client build and backend test suite.

## Production database and first administrator

Configure the production API environment and HTTPS origins as described in the README. Create indexes with a deployment account, then run the bootstrap command once on the new database. In Bash, read the password without echoing it or putting it in the command history.

```bash
npm --prefix server ci --omit=dev
npm --prefix server run db:indexes
read -r -s -p 'Initial administrator password: ' CAMPUSFLOW_INITIAL_PASSWORD
printf '\n'
BOOTSTRAP_ADMIN_PASSWORD="$CAMPUSFLOW_INITIAL_PASSWORD" npm --prefix server run admin:bootstrap -- "Campus Administrator" "administrator@college.edu"
unset CAMPUSFLOW_INITIAL_PASSWORD
npm --prefix server start
```

Build the frontend with `npm --prefix client ci` and `npm --prefix client run build`. Serve `client/dist` over HTTPS with SPA fallback and proxy `/api/v1` to the API. Set the final institution name, contact details, currency and campus time zone before deploying.

## Bug review and limitations

| Finding | Disposition |
|---|---|
| A new production database had no way to create the first administrator. | Added the `admin:bootstrap` command. |
| Archiving a structure could hide its old payments in the student ledger. | The ledger now receives payment history separately from active balances and retains receipt access. |
| Moving a student to another course or an earlier semester could strand historical records. | Updates now reject those changes when attendance, results or payments exist. |
| Attendance could be recorded before admission. | The API now rejects those dates. |
| Draft marks could contribute to an administrator's CGPA view. | Grade summaries now use published results. |
| Dependency advisories affected the original package locks. | Updated the API, MongoDB driver, validation, HTTP client and build dependencies, then regenerated both lockfiles. |
| npm audit still flags React Router v6. | Kept v6 as specified. CampusFlow uses client-side routing, fixed internal links and a bounded pathname allowlist. The audited fix requires a major migration to v7. |
| Large multi-batch submissions can partially succeed if a later write fails. | Attendance and marks upsert by record key. Review the saved rows and retry the remaining changes. This release does not use cross-request transactions. |
| Faculty class cards lack scheduled meeting times. | The system stores teaching assignments and has no timetable model. |
| Announcements reflect admissions and overdue fee notices. | A separate announcement editor and persistent notification inbox are outside the implemented release. |
| Report generation is on demand and bounded. | CSV exports allow up to 10,000 rows and PDFs allow up to 500. Narrow the filters for larger datasets. |

## Hosted preview on Render

Use the repository’s `render.yaml` Blueprint with a dedicated MongoDB Atlas database. The service serves the compiled UI and API on the same HTTPS origin. Render generates two independent signing secrets. The database connection string is supplied directly in the Render dashboard as `MONGODB_URI` and stays out of Git.

1. Create a dedicated Atlas database and database user with read/write privileges scoped to that database.
2. Allowlist the Render service’s outbound CIDR ranges in Atlas. Check the Render service’s **Connect → Outbound** panel for the ranges. Allow your current IP temporarily if you need to run the bootstrap command locally.
3. Import the repository as a Blueprint in Render and provide the connection string including the database name. The default compute plan is Free.
4. Verify `/api/v1/health` returns a ready database, then open `/login` on the assigned Render domain.
5. Run the first-administrator command above against the hosted database with production settings and the assigned HTTPS origin. Use the administrator’s unique password and remove any temporary Atlas access list entry.

The free service is intended for a public demonstration with fictional or empty data and can sleep when idle. Development seeding remains disabled in the hosted environment. For a custom domain, set `CLIENT_ORIGINS` to the allowed HTTPS origins.

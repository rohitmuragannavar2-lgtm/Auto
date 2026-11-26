# AutoSphere

A manufacturer-independent vehicle ownership and service management platform.
The same React application can run as a browser website, an installable PWA,
and a Capacitor-based Android/iOS application. All clients use one Spring Boot
API and one MySQL database.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, JavaScript, Vite 6, HTML5, CSS3 |
| UI and navigation | React Router DOM, Lucide React, GSAP |
| API communication | Axios, REST APIs |
| Backend | Java 21, Spring Boot 3.4.5, Spring Web |
| Persistence | Spring Data JPA, Hibernate, JDBC Template |
| Security | Spring Security, JWT, BCrypt |
| Database | MySQL, SQL, Flyway migrations |
| Mobile and installability | Capacitor 7, PWA, Service Worker |
| Developer tools | VS Code, Maven, npm, Postman, DBeaver |

## Roles

- **OWNER** — manages vehicles, requests service, books appointments, views
  service history, invoices and in-app notifications.
- **ADMIN** — manages owners, vehicles, appointments, service requests, service
  records, invoices, payment status and owner notifications.
- **SERVICE** — handles service operations through the service dashboard. The
  service role does not receive administrator billing permissions.

## Project structure

```text
AutoSphere/
├── backend/
│   ├── src/main/java/com/autosphere/
│   ├── src/main/resources/db/migration/
│   └── pom.xml
├── frontend/
│   ├── public/
│   ├── src/
│   ├── capacitor.config.ts
│   └── package.json
├── docs/
├── .editorconfig
└── README.md
```

## Requirements

- JDK 21
- Maven 3.9 or newer
- Node.js 20 or newer and npm
- MySQL server running locally
- VS Code (recommended)

## Database configuration

The application creates the `minorproject` database automatically when the
configured MySQL account has permission to create databases. Flyway applies
pending migrations from `backend/src/main/resources/db/migration`.

The default local settings are:

```text
DB_HOST=localhost
DB_PORT=3306
DB_NAME=minorproject
DB_USER=root
DB_PASSWORD=
```

If your MySQL root account has a password, set `DB_PASSWORD` before starting
the backend. You can also copy `backend/.env.example` as a reference; Spring
Boot does not automatically load `.env` files, so export the values in your
terminal or configure them in your VS Code run configuration.

### Existing AutoSphere database and V3 checksum repair

Some earlier AutoSphere builds recorded a different checksum for migration V3.
This package includes a guarded Flyway migration strategy for that known case:

1. It checks whether V3 is the only applied migration with a checksum mismatch.
2. It checks that all nine tables created by V3 already exist.
3. Only if both checks pass, it runs Flyway repair and then applies pending
   migrations. Existing application rows are not deleted or recreated.
4. If any V3 table is missing, or another migration also differs, startup stops
   with a protective error instead of silently accepting an incomplete schema.

Back up the `minorproject` database before upgrading any existing installation.
Do not delete `flyway_schema_history` or edit migration files that have already
been applied. For a fresh database, Flyway runs the migrations normally.

## Run the website in VS Code

Open the `AutoSphere` folder in VS Code.

### 1. Start MySQL

Start your local MySQL server and confirm the configured user can create/use the
`minorproject` database.

### 2. Start the backend

Open a VS Code terminal:

```bash
cd backend
mvn spring-boot:run
```

Backend URL: `http://localhost:8080`

Health check: `http://localhost:8080/api/health`

### 3. Start the frontend

Open a second VS Code terminal:

```bash
cd frontend
npm install
npm run dev
```

Website URL: `http://localhost:5173`

The frontend defaults to `http://localhost:8080/api`. To override it, create
`frontend/.env` and set:

```env
VITE_API_URL=http://localhost:8080/api
```

## Demo accounts

The backend seeds or updates these local demonstration accounts at startup.
Change the passwords in your environment before sharing the project.

| Role | Email | Default password |
| --- | --- | --- |
| ADMIN | admin@autosphere.local | Admin@12345 |
| SERVICE | service@autosphere.local | Service@12345 |

New public registrations receive the OWNER role; users cannot register as
ADMIN or SERVICE.

## Build the mobile application

The mobile app uses the same React source and backend. Native platform folders
are generated on the developer's machine and are not included in this ZIP.

### Android

Install Android Studio and its Android SDK, then run:

```bash
cd frontend
npm install
npm run build
npx cap add android
npx cap sync android
npx cap open android
```

### iOS

On macOS, install Xcode, then run:

```bash
cd frontend
npm install
npm run build
npx cap add ios
npx cap sync ios
npx cap open ios
```

For a physical phone, set `VITE_API_URL` to the Mac's LAN IP and port 8080,
not `localhost`. For production, use an HTTPS backend URL. The backend CORS
configuration allows the local Vite origin and Capacitor localhost origins by
default; override it with the comma-separated `FRONTEND_URLS` environment
variable when deploying.

## Database design and reducing redundancy

The schema uses relational references and separate tables for owners, vehicles,
service requests, appointments, service records, catalogue entries, inventory,
invoices and invoice line items. Repeating groups such as invoice items are
stored as child rows rather than comma-separated values. Foreign keys connect
related records, while unique keys protect identifiers such as email, VIN,
registration number, SKU and invoice number.

Invoice line items retain the description, quantity and unit price used at the
time of billing. These are intentional historical snapshots: changing a live
catalogue price must not rewrite an invoice that was already issued. The
invoice's owner is checked against the selected service request by the backend.

## Important project boundaries

- Payment status is recorded by an administrator; there is no payment gateway.
- Owner notifications are stored in the application database; no SMS, email or
  push-notification provider is connected.
- PWA caching covers the app shell/static assets. Authenticated API features
  require a live backend connection.
- Sample vehicle specifications and catalogue prices are demonstration data,
  not manufacturer or dealer quotations.
- The mobile platform folders must be generated locally with Capacitor.
- Review security, backups, privacy requirements and deployment configuration
  before using this demonstration project with real customer data.

## Documentation

See `docs/` for the architecture, database inspection queries, ER diagram,
use-case, DFD, class, sequence, activity and service-request state diagrams.


## Invoice PDF download

The Billing Center now includes a **Download PDF** action for each invoice. Install frontend dependencies with `npm install` (includes `jspdf`), then run `npm run build`.

# Archvizon — System Architecture

## 1. High-Level Architecture

Archvizon uses a decoupled two-tier web architecture:
- **Frontend:** Next.js 14 (App Router, React 18, JavaScript, Tailwind CSS)
- **Backend:** Node.js + Express.js REST API (`/api/v1`)
- **Database:** MongoDB with Mongoose 8 ODM
- **Storage:** Local filesystem (`backend/uploads` / `UPLOAD_DIR`) or S3-compatible object storage (`@aws-sdk/client-s3`, e.g., AWS S3 or Cloudflare R2)
- **Email:** Optional SMTP transactional email via `nodemailer`

Next.js does **not** serve API routes or connect directly to MongoDB; all business logic, authentication, authorization, validation, and file streaming reside in the Express backend.

```mermaid
flowchart LR
    Client["Web Browser (Studio / Client / Admin)"] -->|HTTPS / REST JSON + Multipart| Next["Next.js 14 Frontend (App Router)"]
    Client -->|REST API /api/v1| Express["Express.js API Server"]
    Next -->|NEXT_PUBLIC_API_URL| Express
    Express -->|Mongoose ODM| Mongo[("MongoDB")]
    Express -->|STORAGE_PROVIDER=local| LocalFS[("Local Disk / Persistent Volume")]
    Express -->|STORAGE_PROVIDER=s3| S3[("S3 / Cloudflare R2 Bucket")]
    Express -->|Optional SMTP| SMTP["Nodemailer SMTP Server"]
```

---

## 2. Frontend Architecture (`frontend/`)

- **Framework & Styling:** Next.js `14.2.24` (App Router), React `18.3.1`, Tailwind CSS `3.4.17`, `lucide-react` icons, `three` (`0.187.0` for legacy 3D viewport/panorama components). Deployment blueprint: `frontend/vercel.json`.
- **Application Routes (`frontend/src/app/`):**
  - `/` (`page.js`) — Marketing landing page explaining the 4-question workflow.
  - `/login` (`login/page.js`) — Sign-in and Forgot/Reset Password modal.
  - `/register` (`register/page.js`) — Studio (`PROJECT_MANAGER`) or Client/Developer Firm (`FIRM_OWNER`) workspace registration.
  - `/dashboard` (`dashboard/page.js`) — Role-dispatched workspace (`FirmDashboard`, `ManagerDashboard`, `ArtistDashboard`, `AdminDashboard`).
  - `/projects/new` (`projects/new/page.js`) — Project brief + Original Agreement creation.
  - `/projects/[id]` (`projects/[id]/page.js`) — Main project workspace with 8 tabs (`Agreement & Brief`, `Renders & Deliverables`, `Revisions`, `Change Orders`, `Feedback`, `Source Materials`, `Team`, `Activity Timeline`).
  - `/review/[token]` (`review/[token]/page.js`) — Token-authenticated zero-login client review portal.
  - `/projects/[id]/editor` (`projects/[id]/editor/page.js`) — Legacy 3D scene editor route (de-scoped from main navigation).
- **State & Auth Handling:**
  - `AuthContext` (`frontend/src/contexts/AuthContext.js`) hydrates the current user from `GET /api/v1/auth/me` using the JWT stored in `localStorage` under `archvizon_token`.
  - `ThemeContext` (`frontend/src/contexts/ThemeContext.js`) manages light/dark theme state.
  - Local React `useState` / `useEffect` manages page, modal, and tab state; no Redux or external global state library is used.
- **API Communication Layer (`frontend/src/services/`):**
  - `api.js` wraps `fetch` against `NEXT_PUBLIC_API_URL` (default `http://localhost:5000/api/v1`), injects `Authorization: Bearer <token>`, parses JSON, clears tokens on `401`, and provides `api.upload(endpoint, formData)` for `multipart/form-data`.
  - Domain modules: `authService.js`, `projectService.js`, `deliverableService.js`, `revisionService.js`, `changeOrderService.js`, `reviewPortalService.js`, `assignmentService.js`, `commentService.js`, `organizationService.js`, `notificationService.js`, `analyticsService.js`, `userService.js` (plus legacy `sceneService.js`, `catalogService.js`, `stagingService.js`, `renderService.js`).
  - **File Preview & Download Handling:**
    - Authenticated previews (`<img>`/`<video>`) pass `?token=<jwt>` on `/api/v1/deliverables/:id/preview`.
    - Authenticated file downloads fetch blobs with `Authorization: Bearer <token>` (`deliverableService.downloadDeliverableFile`, `projects/[id]/page.js` `handleDownloadAsset`) and trigger browser downloads via `URL.createObjectURL`.
    - Public review portal previews/downloads hit `/api/v1/review/:token/deliverables/:deliverableId/preview|download`.

---

## 3. Backend Architecture (`backend/`)

- **Entry & App Setup (`backend/server.js`, `backend/src/app.js`):**
  - `server.js` connects to MongoDB (`connectDB`), binds Express to `PORT` (default `5000`), and implements graceful shutdown (`SIGINT`, `SIGTERM`, `uncaughtException`) with idle-connection closing and a 10-second force-exit fallback.
  - `app.js` configures `trust proxy`, `helmet` (`crossOriginResourcePolicy: "cross-origin"`), multi-origin `cors` (`CLIENT_URL`), `morgan` logging (skipped in `test`), `express.json`/`urlencoded` (`10mb`), static serving strictly for `/uploads/renders` and `/uploads/staging`, `/api/v1` routes, 404 handler, and `errorHandler`.
  - Deployment blueprint: `render.yaml` (`healthCheckPath: /api/v1/health`).
- **Layered Request Pipeline:**
  `Route` → `rateLimiter` (on auth & review routes) → `authenticate` → `authorize` / `authorizeFirmLeadership` → `express-validator` (`validate`) → `Controller` → `Service` → `Mongoose Model`.
- **Middleware (`backend/src/middleware/`):**
  - `auth.js` (`authenticate`): Verifies JWT (`Authorization: Bearer` or `?token=`), checks `User.accountStatus === 'ACTIVE'` and `Workspace.status !== 'SUSPENDED'`.
  - `rbac.js` (`authorize`, `authorizeFirmLeadership`): Role checks.
  - `rateLimiter.js`: In-memory sliding window limiters (`authLimiter`: 60 req/15m; `reviewLimiter`: 200 req/15m; disabled when `NODE_ENV === 'test'`).
  - `upload.js` / `stagingUpload.js`: Multer disk storage, extension allowlists, and `MAX_UPLOAD_SIZE_MB` limit (default `50` MB).
  - `validate.js` & `errorHandler.js`: Standardized `{ success: false, message, errors }` responses for `ValidationError`, duplicate keys (`11000` → `409`), `CastError` (`400`), JWT errors (`401`), and `MulterError` (`400`).

---

## 4. Database Schema & Relationships (MongoDB + Mongoose)

```mermaid
erDiagram
    Workspace ||--o{ User : isolates
    Workspace ||--o{ Organization : isolates
    Workspace ||--o{ Project : isolates
    Organization ||--o{ User : members
    User ||--o{ Project : owns
    Project ||--o{ ServiceRequest : requests
    Project ||--o{ Asset : stores
    Project ||--o{ Assignment : allocates
    Project ||--o{ Deliverable : produces
    Deliverable ||--o{ Deliverable : "parentDeliverableId (v1->v2)"
    Asset ||--o| Deliverable : backs
    Deliverable ||--o{ RevisionRequest : receives
    Project ||--o{ ChangeOrder : proposes
    ChangeOrder ||--o{ RevisionRequest : bundles
    Project ||--o{ Comment : discusses
    Project ||--o{ ActivityLog : audits
    User ||--o{ Notification : receives
```

### Core Models (`backend/src/models/`)

| Model | Key Fields | Important Indexes & Constraints |
|---|---|---|
| `Workspace` | `name`, `slug`, `branding: { brandName, logoUrl, primaryColor }`, `plan`, `status`, `ownerId` | `slug` unique index; `status`, `ownerId` indexed |
| `User` | `name`, `email`, `passwordHash` (`select: false`), `role`, `accountType`, `organization`, `organizationId`, `workspaceId`, `accountStatus`, `resetPasswordToken`, `resetPasswordExpires` | `email` unique lowercase; `organizationId`, `workspaceId` indexed |
| `Organization` | `name`, `organizationType`, `contactEmail`, `phone`, `address`, `ownerId`, `workspaceId`, `memberIds[]`, `settings` | `ownerId`, `workspaceId`, `memberIds` indexed |
| `Project` | `projectCode`, `name`, `description`, `propertyType`, `location`, `ownerId`, `organizationId`, `workspaceId`, `agreement` (budget, currency, agreedDeliverablesSummary, includedRevisionRounds, extraCameraAnglePrice, majorChangePolicy, scopeRules[], clientName, agreedAt), `status`, `deadline`, `reviewToken`, `reviewLinkEnabled`, `reviewTokenCreatedAt`, `clarificationRequest` | `projectCode` unique; `reviewToken` unique sparse; `ownerId`, `organizationId`, `workspaceId`, `status` indexed |
| `ServiceRequest` | `projectId`, `serviceType`, `requirements`, `stylePreferences`, `outputSpecifications`, `status` | `projectId` indexed |
| `Asset` | `projectId`, `workspaceId`, `serviceRequestId`, `uploadedBy`, `storageKey`, `originalName`, `mimeType`, `size`, `category`, `version`, `visibility` | `projectId`, `workspaceId` indexed |
| `Assignment` | `projectId`, `serviceRequestId`, `assignedTo`, `assignedBy`, `roleOnProject`, `notes`, `assignedAt` | Unique compound index `(projectId, assignedTo, serviceRequestId)` |
| `Deliverable` | `projectId`, `workspaceId`, `serviceRequestId`, `assetId`, `deliverableType`, `version`, `parentDeliverableId`, `title`, `notes`, `hostedTourUrl`, `originalAssetId`, `metadata`, `uploadedBy`, `reviewStatus`, `approvedBy`, `approvedByName`, `approvedAt` | `projectId`, `workspaceId`, `parentDeliverableId`, `reviewStatus` indexed |
| `RevisionRequest` | `deliverableId`, `projectId`, `workspaceId`, `requestedBy`, `requestedByName`, `description`, `pin: { x, y, locationLabel }`, `pinNumber`, `assessment`, `additionalCost`, `deadlineImpactDays`, `assessedBy`, `assessedAt`, `assessmentReason`, `changeOrderId`, `status`, `response` | `deliverableId`, `projectId`, `workspaceId`, `assessment` indexed |
| `ChangeOrder` | `workspaceId`, `projectId`, `revisionRequestIds[]`, `title`, `reason`, `currency`, `originalProjectPrice`, `additionalAmount`, `revisedProjectPrice`, `deadlineImpactDays`, `status`, `createdBy`, `respondedBy`, `respondedByName`, `respondedAt`, `responseNotes` | `workspaceId`, `projectId`, `status` indexed |
| `Comment` | `projectId`, `workspaceId`, `deliverableId`, `authorId`, `message`, `isInternal` | `projectId`, `workspaceId`, `deliverableId` indexed |
| `Notification` | `recipientId`, `type`, `title`, `message`, `relatedProjectId`, `readAt` | `recipientId`, `relatedProjectId` indexed |
| `ActivityLog` | `actorId`, `actorName`, `projectId`, `workspaceId`, `action`, `entityType`, `entityId`, `metadata`, `timestamp` | `actorId`, `projectId`, `workspaceId`, `timestamp` indexed |
| *Legacy Models* | `Scene`, `ArchitecturalAsset`, `RenderJob`, `StagingJob` | Used only by legacy `/scenes`, `/catalog`, `/render(s)`, `/staging` routes |

---

## 5. Storage & External Integrations

### Storage (`backend/src/services/storageService.js`)
- **Local Mode (`STORAGE_PROVIDER=local` or missing S3 credentials):** Multer writes uploads directly under `config.uploadDir` (`backend/uploads/projects/<projectId>/...`); `Asset.storageKey` stores the relative path.
- **S3 / Cloudflare R2 Mode (`STORAGE_PROVIDER=s3` + `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`):**
  1. Multer writes the incoming upload to local temp disk.
  2. `saveUploadedFile` streams the file via `PutObjectCommand` to S3/R2 and unlinks the local temp file.
  3. `getReadStream` fetches objects via `GetObjectCommand` and pipes through `streamFileResponse` (`backend/src/utils/streamResponse.js`). `getPresignedUrl` exists in `StorageService` (not currently exposed via an HTTP endpoint).
  4. `deleteFile` executes `DeleteObjectCommand` and removes any local copy.

### External Services (Implemented Only)
- **S3 / Cloudflare R2 (`@aws-sdk/client-s3`):** Optional object storage for uploaded assets and deliverables.
- **SMTP Email (`nodemailer` in `backend/src/services/emailService.js`):** Optional transactional emails when `SMTP_HOST`, `SMTP_USER`, and `SMTP_PASS` are configured:
  - `sendReviewLinkEmail` (triggered by `POST /api/v1/projects/:id/review-link/send`)
  - `sendChangeOrderCreatedEmail` (triggered when a `ChangeOrder` is created if project owner has an email)
  - `sendChangeOrderDecisionEmail` (triggered on Change Order approve/reject)
  - `sendPasswordResetEmail` (triggered in `production` mode on `POST /api/v1/auth/forgot-password`)
  - When SMTP is not configured, `EmailService` returns `{ sent: false, simulated: true }`.
- **Legacy Catalog Image Fetch (`renderService.js` / `stagingService.js`):** Background job simulators attempt `fetch()` against preset Unsplash URLs with a local fallback JPEG buffer.
- **Not Present:** No Socket.IO server, no Cloudinary SDK integration, and no payment gateway exist in the codebase.

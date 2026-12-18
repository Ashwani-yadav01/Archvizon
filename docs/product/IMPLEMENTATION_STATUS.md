# Archvizon — Implementation Status & Gap Analysis

This document strictly distinguishes between features that are genuinely working in the codebase, features that are partially implemented or have limitations, and desirable capabilities that do not exist yet.

---

## 1. Implemented (Working in Codebase)

- **Multi-Tenant Workspace & Organization Isolation:**
  - `Workspace` model, `Organization` model, `assertWorkspaceAccess`, and `workspaceId` filtering across users, projects, deliverables, assets, revisions, change orders, comments, analytics, and activity logs.
  - Suspended workspace check in `authenticate` middleware (`backend/src/middleware/auth.js`).
- **Authentication, Registration & Team Provisioning:**
  - Studio/Firm registration (`POST /api/v1/auth/register-firm` with `accountRole` `'PROJECT_MANAGER'` or `'FIRM_OWNER'`), JWT login, `/auth/me`, `/auth/profile`, password reset flow (`forgot-password` / `reset-password` with production token suppression), and `authLimiter` rate limiting.
  - Organization team provisioning (`POST /api/v1/organizations/:id/members/provision`), invite by email, role toggling (`VISUALIZATION_ARTIST` ↔ `PROJECT_MANAGER`), and member removal.
- **Projects, Service Requests & Original Agreements:**
  - Project creation with embedded `agreement` (`budget`, `currency`, `agreedDeliverablesSummary`, `includedRevisionRounds`, `extraCameraAnglePrice`, `majorChangePolicy`, `scopeRules`, `clientName`), auto-generated `AV-*` `projectCode`, search/pagination/filtering, duplication, and `DRAFT` deletion.
  - Brief submission (`DRAFT` → `SUBMITTED`), PM triage (`UNDER_REVIEW`, `AWAITING_INFORMATION` clarification banner/response), and 12-state `ALLOWED_TRANSITIONS` state machine.
- **Private Client Review Portal (`/review/[token]`):**
  - Generate, rotate, revoke, and email private `reviewToken` links; rate-limited (`reviewLimiter`) unauthenticated portal returning studio branding, commercial summary, released renders, revisions, Change Orders, public comments, and sanitized decision history.
- **Versioned Deliverables, Thumbnails, Watermarking & File Storage:**
  - Upload `v1` and `v2+` deliverables (`parentDeliverableId` lineage), internal QA draft gate (`PENDING_INTERNAL_REVIEW` → `READY_FOR_OWNER`), secure preview/download streaming (`streamFileResponse`), dual `local` + `s3`/R2 driver (`storageService.js`), and interactive `v1` vs. `v2` comparison modal (`RenderVersionCompareModal` + `BeforeAfterComparison`).
  - Automated WebP thumbnail generation (`?variant=thumb`) and tiled Archvizon preview watermarking (`imageProcessingService.js` using `sharp` for raster formats + SVG watermark injection) on deliverable upload/new version and lazy backfill (`ensureVariantsForAsset`), while preserving clean high-resolution originals for authorized final downloads.
- **Pin-on-Image Revisions & Scope Assessment:**
  - Click-to-pin percentage `(x, y)` coordinates with sequential `pinNumber` and `locationLabel` via both authenticated routes and `/review/[token]`.
  - PM/Admin classification (`INCLUDED`, `ADDITIONAL_WORK`, `STUDIO_CORRECTION`), automatic `ADDITIONAL_WORK` classification (`exceededIncludedRounds: true`) when `includedRevisionRounds` is exceeded on new deliverable versions, artist revision visibility gating, and `computeCommercialSummary` round tracking.
- **Change Orders & Deadline Automation:**
  - Create Change Orders linked to `ADDITIONAL_WORK` revisions (`Original + Extra = Revised Total`), client `APPROVED`/`REJECTED` decisions (authenticated or via `/review/[token]`), automatic `Project.deadline` extension when `deadlineImpactDays > 0` Change Orders are `APPROVED` (with `previousDeadline`/`newDeadline` logged), automatic unlocking of approved scope for artists, and `ActivityLog` audit records.
- **Agreement Locking & Diff Audit History:**
  - Formal agreement lock & client acceptance (`lockedAt`, `lockedByName`, `clientAccepted`, `clientAcceptedAt`, `clientAcceptedByName`) via `POST /api/v1/projects/:id/agreement/lock` and `POST /api/v1/review/:token/agreement/accept`.
  - Non-admin edits to locked agreements are blocked (`403`), and `ActivityLog` stores before/after `diff` and `agreementDiff` snapshots on updates and locks.
- **Public Review Portal Media Support (`/review/[token]`):**
  - Supports image pin-reviews (`PinnedRenderViewer`), v1 vs. v2 image comparison (`RenderVersionCompareModal`), walkthrough playback (`WalkthroughPlayer` for `WALKTHROUGH_VIDEO` and `hostedTourUrl`), interactive 360° panoramas (`PanoramaViewer`), and split Before/After staging comparisons (`BeforeAfterComparison` streaming `originalAssetId` via `/review/:token/deliverables/:id/original`).
- **Multi-Version Track Approval, Status Scope & Guards:**
  - Track-level latest-version check (`getLatestDeliverablePerTrack` grouped by `parentDeliverableId || _id`) in deliverable approval and project completion checks.
  - `FIRM_OWNER` blocked from studio-internal status transitions (`UNDER_REVIEW`, `AWAITING_INFORMATION`, `ASSIGNED`, `IN_PROGRESS`, `INTERNAL_REVIEW`, `OWNER_REVIEW`, `COMPLETED`).
  - Backend `DRAFT`-only guard on `assetService.deleteAsset` (for non-admins), upload modal limit label aligned with `NEXT_PUBLIC_MAX_UPLOAD_SIZE_MB || 50` MB, `seed.js` `VISUALIZATION_ARTIST` enum fix, and `assertWorkspaceAccess` enforced on legacy `/api/v1/render(s)` and `/api/v1/staging` services.
- **Collaboration, Notifications, Analytics & Admin:**
  - Internal vs. external project comments (`FeedbackCommentsSection`), 30s-polled in-app `NotificationBell`, optional SMTP emails (`emailService.js`), `AnalyticsDashboard` (overview, status distribution, service demand, artist velocity, deadline risks), and `AdminDashboard` (user roles/status, project oversight, `/health` check).

---

## 2. Configuration & Remaining Limitations

1. **Render.yaml vs. Local Storage Configuration:**
   - `render.yaml` defaults `STORAGE_PROVIDER` to `s3` (requiring S3/R2 env vars); if deploying without S3/R2, `STORAGE_PROVIDER=local` requires a persistent disk volume or files will be lost on container restarts.
2. **Legacy / De-Scoped Modules in Repository:**
   - 3D Scene Editor (`/projects/[id]/editor`, `/api/v1/scenes`), Catalog (`/api/v1/catalog`), Simulated Render Studio (`/api/v1/render(s)`), and Simulated Virtual Staging (`/api/v1/staging`) remain mounted on Express (now protected by `assertWorkspaceAccess`) even though hidden from project tabs in the MVP UI.

---

## 3. Not Implemented (Missing Features)

- **Payment Processing & Invoicing:** No Stripe/Razorpay integration, checkout flow, invoice PDF generation, or payment status tracking on `ChangeOrder` or `Project`.
- **Real-Time WebSockets (Socket.IO):** Mentioned in `AGENTS.md` as optional; not implemented. Notifications poll every 30 seconds (`NotificationBell.js`), and comments/revisions require page/action reload.
- **Presigned S3 Upload/Download Endpoints:** `storageService.getPresignedUrl()` exists as a utility method, but no controller/route returns presigned URLs to the browser; all uploads pass through Express/Multer and downloads stream through Express.
- **Multi-User Client Organizations Without Sharing `Workspace` Admin/PM Scope:** While `Organization` exists, `User` registration creates a 1-to-1 `Workspace` + `Organization`; there is no separate self-serve client invitation link for external client logins or granular workspace billing/plan enforcement (`Workspace.plan` is informational only).
- **Automated Background Email Queue / Retries & Email Verification:** `emailService.js` sends emails inline/best-effort without a job queue, retry mechanism, or email-address verification upon signup.
- **Production Cloud Deployment:** Per `TRACK.md`, live deployment to Vercel, Render, and MongoDB Atlas is still pending.

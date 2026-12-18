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
- **Versioned Deliverables & File Storage:**
  - Upload `v1` and `v2+` deliverables (`parentDeliverableId` lineage), internal QA draft gate (`PENDING_INTERNAL_REVIEW` → `READY_FOR_OWNER`), secure preview/download streaming (`streamFileResponse`), dual `local` + `s3`/R2 driver (`storageService.js`), and interactive `v1` vs. `v2` comparison modal (`RenderVersionCompareModal` + `BeforeAfterComparison`).
- **Pin-on-Image Revisions & Scope Assessment:**
  - Click-to-pin percentage `(x, y)` coordinates with sequential `pinNumber` and `locationLabel` via both authenticated routes and `/review/[token]`.
  - PM/Admin classification (`INCLUDED`, `ADDITIONAL_WORK`, `STUDIO_CORRECTION`), artist revision visibility gating, and `computeCommercialSummary` round tracking.
- **Change Orders (Additional Work Proposals):**
  - Create Change Orders linked to `ADDITIONAL_WORK` revisions (`Original + Extra = Revised Total`), client `APPROVED`/`REJECTED` decisions (authenticated or via `/review/[token]`), automatic unlocking of approved scope for artists, and `ActivityLog` audit records.
- **Collaboration, Notifications, Analytics & Admin:**
  - Internal vs. external project comments (`FeedbackCommentsSection`), 30s-polled in-app `NotificationBell`, optional SMTP emails (`emailService.js`), `AnalyticsDashboard` (overview, status distribution, service demand, artist velocity, deadline risks), and `AdminDashboard` (user roles/status, project oversight, `/health` check).

---

## 2. Partially Implemented (Limitations & Code Discrepancies)

1. **Multi-Version Deliverable Approval & Project Completion Check:**
   - **Behavior:** `revisionService.approveDeliverable`, `reviewService.approveDeliverableViaToken`, and `revisionService.completeProject` check **all** non-internal `Deliverable` documents on a project (`every(d => d.reviewStatus === 'APPROVED')`) rather than checking only the latest version per deliverable track (`parentDeliverableId`).
   - **Limitation:** If `v1` has `reviewStatus: 'REVISION_REQUESTED'` and the client approves `v2`, `v1` still counts as unapproved, preventing automatic transition to `APPROVED` and blocking `completeProject` unless `v1` is also approved.
2. **Project Status Transition Role Enforcement:**
   - **Behavior:** `projectService.updateProjectStatus` allows `ADMIN`, `PROJECT_MANAGER`, and owning/same-org `FIRM_OWNER` to call `PATCH /api/v1/projects/:id/status` for any transition in `ALLOWED_TRANSITIONS`, and `projects/[id]/page.js` renders `StatusTransitionControl` for both `isManager` and `isFirmOwner`.
   - **Limitation:** A `FIRM_OWNER` is not prevented by `updateProjectStatus` from invoking studio-internal status transitions like `UNDER_REVIEW`, `ASSIGNED`, or `INTERNAL_REVIEW` if calling that endpoint.
3. **Agreement Mutability & Audit Diffs:**
   - **Behavior:** `Project.agreement` can be modified by `FIRM_OWNER`, `PROJECT_MANAGER`, or `ADMIN` via `PUT /api/v1/projects/:id` anytime before `COMPLETED`/`CANCELLED`.
   - **Limitation:** There is no formal client agreement signature/acceptance lock, and `ActivityLog` only stores `metadata: { updatedFields: [...] }` without before/after agreement snapshots.
4. **Revision Limit Enforcement & Deadline Impact Automation:**
   - **Behavior:** `computeCommercialSummary` tracks `usedRevisionRounds` and floors `remainingRevisionRounds` at `0`.
   - **Limitation:** Exceeding `includedRevisionRounds` does not automatically block requests or auto-mark them `ADDITIONAL_WORK` (classification is manual). Likewise, approving a `ChangeOrder` with `deadlineImpactDays > 0` updates `totalDeadlineImpactDays` in `commercialSummary` but does not automatically extend `Project.deadline`.
5. **Upload Size Label Mismatch & Direct Asset Delete Restriction:**
   - **Behavior:** `DeliverableUploadModal.js` displays `"up to 500MB"`, whereas `backend/src/config/env.js` defaults `MAX_UPLOAD_SIZE_MB` to `50` MB. On `/projects/[id]`, the `Delete` asset button is hidden past `DRAFT` in the UI, though `assetService.deleteAsset` does not restrict deletion to `DRAFT`.
6. **Public Review Portal Media Types (`walkthrough` / `360` / `before-after`):**
   - **Behavior:** `DeliverablePreviewModal.js` (authenticated) renders `WalkthroughPlayer`, `PanoramaViewer`, and `BeforeAfterComparison` for `STAGED_IMAGE`, whereas `frontend/src/app/review/[token]/page.js` currently renders `PinnedRenderViewer` and `RenderVersionCompareModal` (image-focused) without `WalkthroughPlayer` or `PanoramaViewer`.
7. **Seed Script Enum Mismatch (`backend/src/utils/seed.js` line 274):**
   - **Behavior:** `seed.js` passes `roleOnProject: 'LEAD_ARTIST'` in `Assignment.create`, while `Assignment` schema (`backend/src/models/Assignment.js` line 29) restricts `roleOnProject` to `['PROJECT_MANAGER', 'VISUALIZATION_ARTIST']`. Running `seed.js` from scratch on an empty database can fail Mongoose validation on that document.
8. **Legacy / De-Scoped Modules Still Exposed on Backend:**
   - 3D Scene Editor (`/projects/[id]/editor`, `/api/v1/scenes`), Catalog (`/api/v1/catalog`), Simulated Render Studio (`/api/v1/render(s)`), and Simulated Virtual Staging (`/api/v1/staging`) remain in the repository and mounted on Express routes, even though hidden from project tabs in the MVP UI. Note that `renderService.js` and `stagingService.js` do not call `assertWorkspaceAccess` (unlike core MVP services).
9. **Render.yaml vs. Local Storage Configuration:**
   - `render.yaml` defaults `STORAGE_PROVIDER` to `s3` (requiring S3/R2 env vars); if deploying without S3/R2, `STORAGE_PROVIDER=local` requires a persistent disk volume or files will be lost on container restarts.

---

## 3. Not Implemented (Missing Features)

- **Payment Processing & Invoicing:** No Stripe/Razorpay integration, checkout flow, invoice PDF generation, or payment status tracking on `ChangeOrder` or `Project`.
- **Real-Time WebSockets (Socket.IO):** Mentioned in `AGENTS.md` as optional; not implemented. Notifications poll every 30 seconds (`NotificationBell.js`), and comments/revisions require page/action reload.
- **Presigned S3 Upload/Download Endpoints:** `storageService.getPresignedUrl()` exists as a utility method, but no controller/route returns presigned URLs to the browser; all uploads pass through Express/Multer and downloads stream through Express.
- **Multi-User Client Organizations Without Sharing `Workspace` Admin/PM Scope:** While `Organization` exists, `User` registration creates a 1-to-1 `Workspace` + `Organization`; there is no separate self-serve client invitation link for external client logins or granular workspace billing/plan enforcement (`Workspace.plan` is informational only).
- **Automated Background Email Queue / Retries & Email Verification:** `emailService.js` sends emails inline/best-effort without a job queue, retry mechanism, or email-address verification upon signup.
- **Automated Image Thumbnails / Watermarking:** Full-resolution files are streamed directly for both preview and download (`preview` sets `inline`, `download` sets `attachment`, no watermarked low-res preview generation).
- **Production Cloud Deployment:** Per `TRACK.md`, live deployment to Vercel, Render, and MongoDB Atlas is still pending.

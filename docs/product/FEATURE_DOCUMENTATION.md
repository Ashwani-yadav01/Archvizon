# Archvizon — Feature Documentation (Complete Inventory)

This inventory documents every feature present in the Archvizon codebase, including active MVP modules and legacy/de-scoped modules still present in the repository.

---

## 1. Authentication & Account Management
- **What it does:** Studio/firm onboarding (`register-firm`), JWT login (`login`), profile fetch/update (`me`, `profile`), and token-based password reset (`forgot-password`, `reset-password`).
- **Why it exists:** Establishes authenticated, role-tagged, workspace-isolated user sessions.
- **Who uses it:** All authenticated roles (`FIRM_OWNER`, `PROJECT_MANAGER`, `VISUALIZATION_ARTIST`, `ADMIN`).
- **User interaction:** `/register`, `/login` (including Forgot Password modal), and `Navbar` sign-out.
- **Backend flow:** `authRoutes.js` (rate-limited via `authLimiter`: 60 requests / 15 min) → `authValidator.js` → `authController.js` → `authService.js`.
- **Database records:** `User`, `Workspace`, `Organization`.
- **Dependencies:** `AuthContext.js` (`localStorage` key `archvizon_token`), `authenticate` middleware.

---

## 2. Workspaces & Organizations
- **What it does:** Isolates every studio tenant (`Workspace`) and enables firm owners/admins to manage an `Organization`, provision `VISUALIZATION_ARTIST` and `PROJECT_MANAGER` accounts directly, invite existing workspace users, change member roles, or remove members.
- **Why it exists:** Ensures strict multi-tenant data isolation between competing studios and streamlines artist onboarding without public artist self-signup.
- **Who uses it:** Created automatically on `/register`; managed via `OrganizationWorkspace.js` inside `FirmDashboard` and `ManagerDashboard`.
- **Backend flow:** `organizationRoutes.js` → `organizationController.js` → `organizationService.js`; workspace checks enforced globally via `utils/workspaceAccess.js`.
- **Database records:** `Workspace`, `Organization`, `User`, `Notification`.
- **Dependencies:** All project, deliverable, asset, revision, change order, and analytics queries scope by `workspaceId`.

---

## 3. Project & Service Request Management
- **What it does:** Creates, lists (paginated + filtered by `status`, `propertyType`, `search`, `assignedTo`), views, updates, duplicates, submits, and deletes projects, plus CRUD for `ServiceRequest` items (`CGI_RENDERING`, `VIRTUAL_STAGING`, `VIRTUAL_WALKTHROUGH`) and brief clarification workflows.
- **Why it exists:** Centralizes project intake, service specs, and brief validation before production starts.
- **Who uses it:** `FIRM_OWNER`, `PROJECT_MANAGER`, `ADMIN` (create/edit/submit); `VISUALIZATION_ARTIST` (read assigned projects).
- **User interaction:** `/projects/new`, role dashboards, and `/projects/[id]` (`Agreement & Brief` tab, `StatusTransitionControl`, `ClarificationBanner`, `ClarificationModal`).
- **Backend flow:** `projectRoutes.js` → `projectValidator.js` → `projectController.js` / `serviceRequestController.js` → `projectService.js` / `serviceRequestService.js`.
- **Database records:** `Project`, `ServiceRequest`, `ActivityLog`, `Notification`.
- **Dependencies:** Foundation for all nested resources (assets, assignments, deliverables, revisions, change orders, comments).

---

## 4. Original Project Agreements
- **What it does:** Records and displays commercial baseline terms (`clientName`, `budget`, `currency`, `agreedDeliverablesSummary`, `includedRevisionRounds`, `extraCameraAnglePrice`, `majorChangePolicy`, `scopeRules`).
- **Why it exists:** Gives studio and client one shared source of truth for what is included vs. out-of-scope.
- **Who uses it:** `PROJECT_MANAGER`, `FIRM_OWNER`, `ADMIN` (view & edit); `/review/[token]` clients (read-only).
- **User interaction:** Step 2 of `/projects/new`, `ProjectAgreementCard.js` in `/projects/[id]`, and the 4-card header on `/review/[token]`.
- **Backend flow:** Normalized by `ProjectService._normalizeAgreement` during `createProject` and `updateProject`; read by `computeCommercialSummary`.
- **Database records:** Embedded `Project.agreement` subdocument, `ActivityLog`.
- **Dependencies:** `computeCommercialSummary`, `ChangeOrder`, `RevisionAssessmentModal` (pre-fills `extraCameraAnglePrice`).

---

## 5. Private Client Review Portal (`/review/[token]`)
- **What it does:** Generates, rotates, revokes, and emails a private token URL (`/review/[token]`) allowing external clients to inspect released deliverables, compare versions, submit pinned revisions, respond to Change Orders, approve final outputs, and download high-res files without signing up.
- **Why it exists:** Eliminates client login friction while keeping internal drafts (`PENDING_INTERNAL_REVIEW`) and internal studio notes (`isInternal: true`) private.
- **Who uses it:** Studios (`ReviewLinkCard.js` to manage/email link) and external clients (`/review/[token]`).
- **Backend flow:** `projectRoutes.js` (`/:id/review-link`, `/:id/review-link/send`) for management; `reviewRoutes.js` (protected by `reviewLimiter`: 200 req / 15 min) → `reviewController.js` → `reviewService.js`.
- **Database records:** `Project` (`reviewToken`, `reviewLinkEnabled`, `reviewTokenCreatedAt`), `Deliverable`, `RevisionRequest`, `ChangeOrder`, `Comment`, `ActivityLog`, `Notification`.
- **Dependencies:** `emailService.js`, `storageService.js`, `PinnedRenderViewer.js`, `RenderVersionCompareModal.js`, `ChangeOrderPanel.js`.

---

## 6. Deliverables & Render Version Management
- **What it does:** Allows assigned artists (and Admins) to upload initial deliverables (`v1`) and subsequent iterations (`v2`, `v3`, ...) across 5 types (`IMAGE_RENDER`, `STAGED_IMAGE`, `WALKTHROUGH_VIDEO`, `PANORAMA_360`, `MODEL_3D`), gate drafts behind `PENDING_INTERNAL_REVIEW`, release to clients, preview, download, and compare versions.
- **Why it exists:** Preserves full render history and prevents accidental client exposure of unreviewed artist drafts.
- **Who uses it:** `VISUALIZATION_ARTIST` (upload), `PROJECT_MANAGER` (internal QA & release), `FIRM_OWNER` & `/review/[token]` clients (preview, compare, approve, download).
- **User interaction:** `DeliverablePanel.js`, `DeliverableUploadModal.js`, `DeliverablePreviewModal.js`, `DeliverableVersionList.js`, `RenderVersionCompareModal.js`, `BeforeAfterComparison.js`, `WalkthroughPlayer.js`, `PanoramaViewer.js`, `FormatLimitationsModal.js`.
- **Backend flow:** `projectRoutes.js` (`POST /:projectId/deliverables`) and `deliverableRoutes.js` (`/:id`, `/:id/versions`, `/:id/status`, `/:id/preview`, `/:id/download`) → `deliverableController.js` → `deliverableService.js` → `streamResponse.js`.
- **Database records:** `Deliverable`, `Asset`, `Project`, `Notification`, `ActivityLog`.
- **Dependencies:** `storageService.js`, `upload.js` (Multer), `PinnedRenderViewer.js`.

---

## 7. Asset Storage (Local & S3/R2)
- **What it does:** Stores uploaded source CAD/reference files and deliverable binaries either on local disk (`UPLOAD_DIR` / `backend/uploads`) or S3-compatible object storage (e.g., AWS S3 / Cloudflare R2 via `@aws-sdk/client-s3`), and streams downloads/previews through authorization-checked routes.
- **Why it exists:** Keeps binary files out of MongoDB and prevents unauthenticated public access to `uploads/projects`.
- **Who uses it:** All project participants (via `Source Materials` tab, `DeliverablePanel`, and `/review/[token]`).
- **Backend flow:** Multer (`upload.js`) writes temp file → `storageService.saveUploadedFile` (if S3 configured, uploads and deletes temp file) → `Asset` metadata saved in MongoDB → streamed via `streamFileResponse` (`assetController.js`, `deliverableController.js`, `reviewController.js`).
- **Database records:** `Asset`.
- **Dependencies:** `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner` (`getPresignedUrl` helper exists in `storageService.js`).

---

## 8. Pin-on-Image Annotations & Revision Management
- **What it does:** Interactive image viewer where clients click on a render to place numbered `(x, y)` percentage pins with location labels and descriptions, paired with studio PM scope classification (`INCLUDED`, `ADDITIONAL_WORK`, `STUDIO_CORRECTION`), artist responses, and round-usage tracking.
- **Why it exists:** Replaces ambiguous chat feedback with exact spatial annotations and connects every change request to the project's remaining revision rounds or extra-work pricing.
- **Who uses it:** Clients (`FIRM_OWNER` / `/review/[token]`), `PROJECT_MANAGER` / `ADMIN` (classification), `VISUALIZATION_ARTIST` (execution & response).
- **User interaction:** `PinnedRenderViewer.js`, `RevisionTimeline.js`, `RevisionAssessmentModal.js`, `RevisionRequestModal.js`, `RevisionResponseModal.js`.
- **Backend flow:** `deliverableRoutes.js` (`POST/GET /:deliverableId/revisions`), `revisionRoutes.js` (`PATCH /:revisionId/assess`, `PATCH /:revisionId/respond`), `reviewRoutes.js` → `revisionController.js` / `reviewController.js` → `revisionService.js` / `reviewService.js`.
- **Database records:** `RevisionRequest`, `Deliverable`, `Project`, `Notification`, `ActivityLog`.
- **Dependencies:** `computeCommercialSummary`, `ChangeOrder`.

---

## 9. Change Orders (Additional Work Proposals)
- **What it does:** Bundles `ADDITIONAL_WORK` revision requests (or custom extra scope) into formal proposals showing `Original Price + Additional Work = Revised Total` and `deadlineImpactDays`, requiring client `APPROVED` or `REJECTED` sign-off.
- **Why it exists:** Protects studio revenue by gating out-of-scope artist work behind documented client price approval.
- **Who uses it:** `PROJECT_MANAGER` / `ADMIN` (create), `FIRM_OWNER` / `/review/[token]` clients (approve/decline). Hidden from `VISUALIZATION_ARTIST`.
- **User interaction:** `ChangeOrderPanel.js` (`Change Orders` tab in `/projects/[id]` and `/review/[token]`).
- **Backend flow:** `projectRoutes.js` (`GET/POST /:projectId/change-orders`), `changeOrderRoutes.js` (`POST /:changeOrderId/respond`), `reviewRoutes.js` → `changeOrderController.js` → `changeOrderService.js`.
- **Database records:** `ChangeOrder`, `RevisionRequest`, `Project`, `Notification`, `ActivityLog`.
- **Dependencies:** `emailService.js`, `computeCommercialSummary`, artist visibility gating in `projectService` & `revisionService`.

---

## 10. Team Assignments, Comments, Notifications & Activity Logs
- **Team Assignments (`TeamAssignmentPanel.js`):** PM/Owner/Admin allocates `VISUALIZATION_ARTIST` or `PROJECT_MANAGER` users (optionally per `ServiceRequest`) via `/api/v1/projects/:projectId/assignments`. Uses `Assignment` with unique compound index `(projectId, assignedTo, serviceRequestId)`.
- **Comments (`FeedbackCommentsSection.js`):** Threaded project feedback supporting `isInternal: true` notes (visible only to Artists, PMs, and Admins; hidden from `FIRM_OWNER` and `/review/[token]`) via `POST /api/v1/projects/:projectId/comments` and `DELETE /api/v1/comments/:commentId`.
- **In-App Notifications (`NotificationBell.js`):** Polls `GET /api/v1/notifications` every 30 seconds; supports mark-read (`PATCH /:id/read`, `PATCH /read-all`) and deep-linking to `/projects/[id]`.
- **Activity Logs:** Immutable audit trail (`ActivityLog`) displayed in the `Activity Timeline` tab and sanitized in `/review/[token]` `Decision History`.

---

## 11. Analytics & Platform Administration
- **Production Analytics (`AnalyticsDashboard.js`):** Available inside `ManagerDashboard` (`Production Analytics` tab). Queries `/api/v1/analytics/overview`, `status-distribution`, `services`, `velocity` (staff-only), and `risks` (overdue, due within 3 days, blocked on clarification).
- **Platform Admin (`AdminDashboard.js`):** User directory search/filter, role assignment (`PATCH /api/v1/users/:id/role`), account status toggling (`ACTIVE` / `SUSPENDED` via `PATCH /api/v1/users/:id/status`), global project oversight, and live `/api/v1/health` status card.

---

## 12. Legacy / De-Scoped Modules Still Present in Codebase
Per `TRACK.md`, the following modules were de-scoped from the MVP project navigation (`projects/[id]/page.js`) but remain present as routes/components:
- **Browser 3D Scene Editor:** `frontend/src/app/projects/[id]/editor/page.js`, `components/editor/*`, `backend/src/routes/sceneRoutes.js`, `catalogRoutes.js`, `Scene`, `ArchitecturalAsset`.
- **Simulated Headless Render Studio:** `components/rendering/RenderStudio.js`, `backend/src/routes/renderRoutes.js`, `RenderJob` (uses Unsplash catalog URLs / fallback JPEG with `setTimeout` steps).
- **Simulated AI Virtual Staging Studio:** `components/staging/VirtualStagingStudio.js`, `backend/src/routes/stagingRoutes.js`, `StagingJob` (uses Unsplash catalog URLs / fallback JPEG with `setTimeout` steps).

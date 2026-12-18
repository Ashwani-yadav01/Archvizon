# Archvizon — 5-Day MVP Delivery Plan (`TRACK.md`)

**Product Focus:** Revision, Scope & Change-Order Management Platform for Architectural Visualization Studios  
**Tech Stack:** Next.js (React, Tailwind CSS) · Node.js & Express.js (`/api/v1`) · MongoDB & Mongoose  
**Sprint Duration:** 5 Days  
**Status Legend:** `🔴 Not Started` · `🟡 In Progress` · `🟢 Completed`

---

## 1. Core Purpose (The 4 Questions Archvizon Answers)

Every feature in this 5-day build serves **one goal**: protecting visualization studios from uncontrolled revisions and unpaid extra work by answering four questions on every project:
1. **What did we promise the client?** *(Original Agreement: budget, deliverables, included revision rounds, extra-work pricing & scope rules)*
2. **What changes is the client requesting?** *(Uploaded renders + Pin-on-image revision requests)*
3. **Which changes are included, and which require additional payment?** *(Studio classification + Change Order / Additional Work approval before starting extra work)*
4. **Has the client approved the final work?** *(v1 vs. v2 comparison, decision history & final sign-off)*

---

## 2. Explicit Scope Boundaries

### Building Now (5-Day MVP Journey)
1. **Studio Workspace & Isolation:** Multi-tenant `Workspace` (`workspaceId`) so each studio has private branding, team, clients, projects, and agreements.
2. **Project & Agreement Setup:** Studio defines budget, deliverables count, included revision rounds, additional camera angle rate, and major-change policy before work starts.
3. **Private Client Review Link (`/review/[token]`):** Frictionless secure link where the client sees the project, remaining revision rounds, renders, and pending approvals without complicated signup.
4. **Render Review & Pin-on-Image Annotations:** Studio uploads render versions (`v1`, `v2`…); client clicks directly on image locations to submit numbered revision requests.
5. **Revision Assessment (Scope Check):** Studio classifies each request as `INCLUDED`, `ADDITIONAL_WORK` (`+₹X`), or `STUDIO_CORRECTION`.
6. **Change Orders & Approvals:** Platform generates an **Additional Work Proposal** (`Original Price + Additional Work = Revised Price`); client clicks **Approve** or **Decline** with timestamped history before extra work begins.
7. **Final Sign-Off & Delivery:** Client compares `v1` vs. `v2`, approves final deliverables, and downloads final high-res files with complete decision history preserved.

### Explicitly NOT Building in This Release
- ❌ 3D modeling software / Browser 3D editor (`Viewport3D` hidden/de-scoped from MVP UI)
- ❌ Simulated auto-rendering (`RenderStudio`) or AI virtual staging (`VirtualStagingStudio`)
- ❌ 360-degree viewer / Walkthrough player (deferred to later)
- ❌ AI revision classification & Payment gateway (deferred to later)
- ❌ Full accounting software, complete CRM, or video editing

---

## 3. 5-Day Timeline Overview

| Day | Focus | Status | Core Deliverable |
|---|---|---|---|
| **Day 1** | De-scope UI, `Workspace` Isolation & Project Agreement | 🟢 Completed | Hide 3D/staging tabs, add `Workspace` + `Project` agreement fields |
| **Day 2** | Private Client Review Link & Render Version Comparison | 🟢 Completed | `/review/[token]` backend + frontend portal with `v1`/`v2` view |
| **Day 3** | Pin-on-Image Annotations & Revision Classification | 🟢 Completed | Interactive `(x, y)` image pins + Studio Scope Assessment panel |
| **Day 4** | Change Orders (Additional Work Proposals) & Final Approval | 🟢 Completed | `ChangeOrder` workflow, client approve/decline & final delivery |
| **Day 5** | Dual-Studio Seed, Tests, Cloud Storage & Deployment | 🟡 In Progress | Cross-tenant tests, S3/R2 storage config, seed ready (pending live deploy) |

---

## 4. Detailed Day-by-Day Plan

### Day 1 — Scope Reset, Multi-Tenant `Workspace` & Project Agreement
- [x] **UI Cleanup:** Hide/remove 3D Editor, Render Studio, Virtual Staging, and Walkthrough/360° tabs from project navigation so the workspace focuses purely on Agreements, Renders, Revisions, Change Orders, and Delivery.
- [x] **Workspace Isolation:**
  - Create `Workspace` Mongoose model (`name`, `slug`, `branding: { brandName, logoUrl, primaryColor }`, `plan`, `status`).
  - Add indexed `workspaceId` to `User`, `Organization`, `Project`, `Deliverable`, `Asset`, `RevisionRequest`, `Comment`, and `ActivityLog`.
  - Enforce `workspaceId` filtering across auth middleware and services.
- [x] **Project Agreement Schema & UI:**
  - Add `agreement` fields to `Project`: `budget`, `currency` (default `INR` / `₹`), `agreedDeliverablesSummary`, `includedRevisionRounds`, `extraCameraAnglePrice`, `majorChangePolicy`, `scopeRules`.
  - Update New Project / Project Brief UI so studio managers define the original agreement before starting work.

### Day 2 — Private Client Review Link (`/review/[token]`) & Render Versioning
- [x] **Backend Review Link Endpoints:**
  - Add `reviewToken`, `reviewLinkEnabled`, `reviewTokenCreatedAt` on `Project` (plus endpoint to generate/rotate/revoke link).
  - Create public-scoped (token-validated) review endpoints under `/api/v1/review/:token` returning project agreement summary, revision round counter, deliverables (`v1`, `v2`…), revision requests, and pending change orders (without exposing internal studio notes).
- [x] **Frontend Client Review Portal (`/review/[token]`):**
  - Build clean client view showing: Agreed Price & Deliverables, Remaining Included Revision Rounds, Uploaded Renders, Version switcher / `v1` vs `v2` comparison, and Final Approval button.

### Day 3 — Pin-on-Image Annotations & Revision Assessment
- [x] **Extend `RevisionRequest` Model & API:**
  - Add `pin: { x, y, locationLabel }`, `assessment: 'PENDING' | 'INCLUDED' | 'ADDITIONAL_WORK' | 'STUDIO_CORRECTION'`, `additionalCost`, `deadlineImpactDays`, `assessedBy`, `assessedAt`, `assessmentReason`.
  - Support submitting pinned revision requests both from authenticated client accounts and `/review/[token]`.
  - Add Studio Assessment endpoint (`PATCH /api/v1/revisions/:id/assess`) for `PROJECT_MANAGER` / `ADMIN`.
- [x] **Frontend Pin & Scope Assessment UI:**
  - Build interactive click-to-pin render viewer (numbered pins on image + side list of requests with location tags).
  - Build Studio **Revision Assessment Panel** to mark each request as `Included`, `Additional Work (+₹)`, or `Studio Correction`.

### Day 4 — Change Orders (Additional Work Proposals) & Final Delivery
- [x] **New `ChangeOrder` Model & API:**
  - Fields: `workspaceId`, `projectId`, `revisionRequestIds`, `title`, `reason`, `originalProjectPrice`, `additionalAmount`, `revisedProjectPrice`, `status` (`AWAITING_APPROVAL`, `APPROVED`, `REJECTED`), `createdBy`, `respondedByName`, `respondedAt`.
  - Endpoints to create a Change Order from `ADDITIONAL_WORK` requests and for Client to `APPROVE` or `REJECT` (authenticated or via `/review/[token]`), recording full `ActivityLog` history and updating project commercial summary.
- [x] **Artist Execution & Final Sign-Off:**
  - Artists view only approved requests, upload `v2+` renders, and clients compare `v1` vs. `v2` and trigger **Final Deliverable Approval** + secure high-res download.

### Day 5 — Seeding, Tests, Storage & Live Launch
- [x] **Realistic Demo Seed (`seed.js`):**
  - Seed **XYZ Visualizations** with *"Luxury Apartment, Gorakhpur"* (Client: *ABC Developers*, Budget: `₹50,000`, 5 exterior renders, 3 included rounds, Extra camera angle: `₹3,000`) + a second isolated studio (*Lumen 3D*) to prove tenant isolation.
- [x] **Automated Verification:**
  - Update and run backend Jest + Supertest suite (`npm test`) covering agreement rules, `/review/:token`, pin creation, revision classification, change-order approval, and cross-workspace `403`/`404` isolation.
  - Run `npm run build` in `frontend/` and fix any build errors.
- [ ] **Cloud Storage & Deploy:**
  - [x] Configure S3 / Cloudflare R2 storage driver (`@aws-sdk/client-s3` in `storageService.js`) + transactional email notifications (`nodemailer` in `emailService.js`) for review links & change orders, plus `render.yaml` and `frontend/vercel.json` deployment blueprints.
  - [ ] Deploy Frontend (Vercel), Backend (Render/Railway), and MongoDB Atlas with live cloud credentials so the 6-step MVP is hosted for validating with studio owners.

---

## 5. Product & System Architecture Documentation (`docs/product/`)

- [x] `docs/product/PRODUCT_OVERVIEW.md` — Product purpose, problem statement, target market, value proposition, and core capabilities.
- [x] `docs/product/USER_ROLES_AND_PERMISSIONS.md` — Authenticated roles (`FIRM_OWNER`, `PROJECT_MANAGER`, `VISUALIZATION_ARTIST`, `ADMIN`), `/review/[token]` client scope, permission matrix, and backend RBAC enforcement.
- [x] `docs/product/COMPLETE_PRODUCT_WORKFLOW.md` — End-to-end project lifecycle from workspace registration through agreements, deliverables, pin reviews, Change Orders, and completion.
- [x] `docs/product/BUSINESS_LOGIC.md` — Concept distinctions, commercial summary & round counting, revision assessment, Change Order rules, versioning, and state machine transitions.
- [x] `docs/product/FEATURE_DOCUMENTATION.md` — Complete inventory of active MVP features and legacy/de-scoped modules.
- [x] `docs/product/SYSTEM_ARCHITECTURE.md` — Frontend, backend, MongoDB schema relationships, storage drivers, and SMTP email integration.
- [x] `docs/product/API_AND_DATA_FLOW.md` — Full `/api/v1` endpoint inventory and step-by-step code traces across UI, routes, middleware, controllers, services, and models.
- [x] `docs/product/IMPLEMENTATION_STATUS.md` — Verified breakdown of implemented features, partial implementations/code discrepancies, and unimplemented capabilities.

---

## 6. Codebase Cleanup & Dead Code Removal (Completed)

- **Deleted 6 Dead Frontend Files (~1,524 LOC removed):** `RenderStudio.js`, `VirtualStagingStudio.js`, `staging/BeforeAfterComparison.js` (duplicate of `walkthrough/BeforeAfterComparison.js`), `WalkthroughMode.js`, `renderService.js`, and `stagingService.js`, plus empty `components/rendering/` and `components/staging/` directories.
- **Removed Unused Dependencies:** Uninstalled `@aws-sdk/s3-request-presigner` from `backend/package.json` and `clsx` + `tailwind-merge` from `frontend/package.json`.
- **Removed Unused Imports & Exports:** Cleaned unused requires across 8 backend files and unused Lucide/React imports across 22 frontend files.
- **Consolidated Duplicated Logic:**
  - Unified `downloadRevisionAttachment` in `reviewController.js` onto `streamFileResponse` (fixing an unimported `fs` reference).
  - Extracted `storageService.resolveReadableAsset` and removed unused `getPresignedUrl`, deduplicating S3/local file resolution across `assetService`, `deliverableService`, and `reviewService`.
  - Created `backend/src/utils/revisionHelpers.js` (`resolveRevisionPin`, `normalizeChangeOrderDecision`) shared by `revisionService`, `reviewService`, and `changeOrderService`.
  - Extracted `projectService._authorizeReviewLinkManager` shared by `generateReviewLink`, `revokeReviewLink`, and `sendReviewLinkEmail`.
  - Extracted `downloadFileFromUrl` in `frontend/src/utils/assetUrl.js` shared by `deliverableService`, `reviewPortalService`, and `app/projects/[id]/page.js`.
- **Intentionally Retained:** `/projects/[id]/editor` (`components/editor/*`, `sceneService.js`, `catalogService.js`) and backend `sceneRoutes`/`catalogRoutes`/`stagingRoutes`/`renderRoutes` remain active and tested by `scene.test.js`, `catalog.test.js`, and `stagingAndRendering.test.js`; `workspaceAccess.scopeFilterByWorkspace` and frontend API client wrapper methods matching active REST routes are retained.
- **Remaining:** Live cloud deployment (Vercel / Render / MongoDB Atlas) and optional execution of the 3 MongoDB-backed test suites (`catalog.test.js`, `scene.test.js`, `stagingAndRendering.test.js`) against a live MongoDB instance.

---

## 7. Next.js & Full-Stack Performance Optimization Audit

### Performance Issues Discovered
1. **Heavy Client Bundles (`three` leaked into project portal):** `DeliverablePanel` → `DeliverablePreviewModal` → `PanoramaViewer` statically imported `three`, inflating `/projects/[id]` First Load JS to **288 kB** (larger than `/projects/[id]/editor` at 285 kB). `/dashboard` also statically bundled all 4 role dashboards + `AnalyticsDashboard` + `OrganizationWorkspace`, and `/projects/[id]` statically bundled all 8 tab panels and modals.
2. **Unnecessary Client-Side Rendering & API Waterfalls:**
   - `/` (`src/app/page.js`) was marked `'use client'` solely to toggle two CTA buttons via `useAuth()`.
   - `/review/[token]` (`src/app/review/[token]/page.js`) was purely client-rendered, causing a blank spinner followed by an `OPTIONS` CORS preflight + `GET /api/v1/review/:token` waterfall (533 ms) before discovering the primary render preview `<img>`.
   - `/projects/[id]` waited for `GET /auth/me` to finish before starting `GET /projects/:id`.
3. **High Cumulative Layout Shift (CLS) & Console 404s:**
   - Missing `/favicon.ico` caused a `404` network console error on every route.
   - `PinnedRenderViewer` rendered preview `<img>` elements without explicit dimensions or aspect-ratio reservation (`CLS: 0.159` on `/review/[token]` in Lighthouse; `0.9405` in CDP).
   - Minimal loading spinner cards caused the `<footer>` (`mt-auto`) to jump down once content loaded (`CLS: 1.4066` on `/dashboard`, `4.6306` on `/projects/[id]` in CDP).
   - `ThemeProvider` mutated `document.documentElement.classList` after hydration, triggering post-hydration style/layout recalculation.
4. **Unmemoized Contexts, Polling, & Lint Warnings:** `AuthContext` and `ThemeContext` recreated context objects on every render; `NotificationBell` polled `/notifications` every 30s even when `document.hidden` was true and kept a global `mousedown` listener active while closed; `next lint` reported 8 `react-hooks/exhaustive-deps` warnings.
5. **Backend Payload & Query Overhead:** Express lacked gzip compression for JSON payloads (`4,770` bytes uncompressed on `/review/:token`), and `analyticsService.getArtistVelocity` queried per-artist counts sequentially.

### Optimizations Implemented
- **Next.js Config, Assets & Fonts:**
  - Updated `frontend/next.config.js` (`poweredByHeader: false`, `compress: true`, `images.formats: ['image/avif', 'image/webp']`, `images.remotePatterns`, `experimental.optimizePackageImports: ['lucide-react']`).
  - Added `frontend/src/app/icon.svg` to eliminate the `/favicon.ico` 404 console error.
  - Loaded `Inter` via `next/font/google` (`display: 'swap'`, CSS variable `--font-inter`) in `frontend/src/app/layout.js` + `tailwind.config.js`, and added a synchronous `<head>` theme init script so `dark`/`light` classes apply before first paint.
  - Memoized `AuthContext` and `ThemeContext` provider values and callbacks (`useMemo`, `useCallback`) and guarded redundant `classList` DOM writes.
- **Server Components & SSR Elimination of Waterfalls:**
  - Converted `frontend/src/app/page.js` to a Server Component and extracted interactive CTA buttons into `frontend/src/components/home/HomeHeroActions.js`.
  - Converted `frontend/src/app/review/[token]/page.js` to a Server Component that pre-fetches `/api/v1/review/:token` (`cache: 'no-store'`, 4s abort timeout) and passes `initialData`/`initialError` to `frontend/src/components/review/ClientReviewPortal.js` (with deterministic `'en-IN'` UTC date formatting to prevent React hydration mismatches).
  - Started `GET /projects/:id` immediately when a stored JWT token exists in `frontend/src/app/projects/[id]/page.js` (parallel with `/auth/me`).
  - Added height-matched `loading.js` skeletons for `/dashboard`, `/projects/[id]`, and `/review/[token]`.
- **Code Splitting & Dynamic Imports:**
  - Dynamically imported `PanoramaViewer` (`ssr: false`), `WalkthroughPlayer`, `BeforeAfterComparison`, `FormatLimitationsModal`, and `RevisionAssessmentModal` in `DeliverablePreviewModal.js` (keeping `three` out of `/projects/[id]` initial bundle).
  - Dynamically imported modals in `DeliverablePanel.js`, `RevisionTimeline.js`, and `StatusTransitionControl.js`, and mounted modals conditionally only when opened.
  - Dynamically imported the 4 role dashboards in `dashboard/page.js`, `AnalyticsDashboard`/`OrganizationWorkspace`/`ClarificationModal` in `ManagerDashboard.js` and `FirmDashboard.js`, tab panels in `projects/[id]/page.js`, and `Viewport3D` (`ssr: false`) + `AssetLibraryDrawer` in `projects/[id]/editor/page.js`.
- **CLS, Image Loading, Polling & Hook Fixes:**
  - Reserved container height (`min-h-[260px] sm:min-h-[380px]`) and added `width={1280} height={720} fetchPriority="high"` in `PinnedRenderViewer.js`; added `loading="lazy" decoding="async"` on grid thumbnails in `FirmDashboard.js` and `DeliverablePanel.js`.
  - Paused `NotificationBell.js` polling when `document.hidden` is true, refreshed on tab visibility, and attached `mousedown` listener only while the dropdown is open.
  - Memoized derived metrics/filters (`useMemo`) in `FirmDashboard.js`, `ManagerDashboard.js`, `DeliverablePanel.js`, `PinnedRenderViewer.js`, and `RenderVersionCompareModal.js`, and fixed all 8 `react-hooks/exhaustive-deps` warnings.
- **Backend API Optimizations:**
  - Added built-in `zlib.gzip` response compression middleware in `backend/src/app.js` for JSON responses >= 1 KB (non-test environments).
  - Parallelized `analyticsService.getOverviewMetrics` queries and `analyticsService.getArtistVelocity` artist aggregations via `Promise.all`.

### Files Modified / Added
- **Frontend Modified:** `frontend/next.config.js`, `frontend/tailwind.config.js`, `frontend/src/app/layout.js`, `frontend/src/app/page.js`, `frontend/src/app/dashboard/page.js`, `frontend/src/app/projects/[id]/page.js`, `frontend/src/app/projects/[id]/editor/page.js`, `frontend/src/app/review/[token]/page.js`, `frontend/src/contexts/AuthContext.js`, `frontend/src/contexts/ThemeContext.js`, `frontend/src/components/common/Navbar.js`, `frontend/src/components/notifications/NotificationBell.js`, `frontend/src/components/dashboard/FirmDashboard.js`, `frontend/src/components/dashboard/ManagerDashboard.js`, `frontend/src/components/dashboard/AdminDashboard.js`, `frontend/src/components/analytics/AnalyticsDashboard.js`, `frontend/src/components/deliverables/DeliverablePanel.js`, `frontend/src/components/deliverables/DeliverablePreviewModal.js`, `frontend/src/components/deliverables/DeliverableVersionList.js`, `frontend/src/components/deliverables/RenderVersionCompareModal.js`, `frontend/src/components/revisions/PinnedRenderViewer.js`, `frontend/src/components/revisions/RevisionTimeline.js`, `frontend/src/components/projects/StatusTransitionControl.js`, `frontend/src/components/editor/Viewport3D.js`
- **Frontend Added:** `frontend/src/app/icon.svg`, `frontend/src/components/home/HomeHeroActions.js`, `frontend/src/components/review/ClientReviewPortal.js`, `frontend/src/app/dashboard/loading.js`, `frontend/src/app/projects/[id]/loading.js`, `frontend/src/app/review/[token]/loading.js`
- **Backend Modified:** `backend/src/app.js`, `backend/src/services/analyticsService.js`

### Before-and-After Measurements (Production Build: `next build` + `next start`)

#### 1. Next.js Bundle Sizes (`npm run build`)
| Route | Before (Route / First Load JS) | After (Route / First Load JS) | Delta |
|---|---|---|---|
| `/` | `4.91 kB` / `99.3 kB` | `2.09 kB` / `97.2 kB` | **-57% route JS** |
| `/dashboard` | `22.8 kB` / `117 kB` | `3.08 kB` / `91 kB` | **-26 kB (-22% First Load)** |
| `/projects/[id]` | `27.1 kB` / `288 kB` | `12.1 kB` / `112 kB` | **-176 kB (-61.1% First Load)** |
| `/projects/[id]/editor` | `40.9 kB` / `285 kB` | `16.9 kB` / `112 kB` | **-173 kB (-60.7% First Load)** |
| `/review/[token]` | `5.53 kB` / `110 kB` | `12.1 kB` / `105 kB` | **-5 kB First Load + SSR** |

#### 2. Lighthouse Audits (Headless Chrome Mobile Emulation)
| Route | Metric | Before | After |
|---|---|---|---|
| `/` | Performance Score | `79` | `82` (`95` uncontested run) |
| `/` | FCP / LCP | `1.3 s` (1302 ms) / `1.3 s` | **`0.8 s` (777 ms) / `0.8 s`** (-40%) |
| `/` | Speed Index / TBT | `2.1 s` / `890 ms` | **`1.3 s` / `743 ms`** (`251 ms` on `95` run) |
| `/` | CLS / Best Practices | `0` / `96` (1 error: `/favicon.ico` 404) | **`0` / `100` (0 console errors)** |
| `/review/xyz-gorakhpur-review-2026` | Performance Score | `68` | **`85`** (+17) |
| `/review/xyz-gorakhpur-review-2026` | FCP / LCP | `0.9 s` (851 ms) / `2.7 s` (2736 ms) | `0.9 s` (886 ms) / **`2.6 s` (2626 ms)** |
| `/review/xyz-gorakhpur-review-2026` | TBT / CLS | `920 ms` / `0.159` | **`460 ms` (-50%) / `0` (-100%)** |
| `/review/xyz-gorakhpur-review-2026` | Best Practices | `96` (`/favicon.ico` 404) | **`100` (0 console errors)** |

#### 3. Headless Chrome CDP Runtime Measurements (Desktop Viewport, Authenticated Flows)
| Route | Metric | Before | After |
|---|---|---|---|
| `/review/xyz-gorakhpur-review-2026` | LCP / CLS | `1072 ms` / `0.9405` | **`412 ms` (-62%) / `0.1336` (-86%)** |
| `/dashboard` | FCP / CLS / JS Transfer | `100 ms` / `1.4066` / `29.3 KB` | **`40 ms` / `0.1867` (-87%) / `0-6.3 KB`** |
| `/projects/6b20ca1726b76475ce023c72` | FCP / LCP / CLS | `308 ms` / `2104 ms` / `4.6306` | **`108 ms` / `280 ms` (-87%) / `0.3977` (-91%)** |
| `/projects/6b20ca1726b76475ce023c72` | JS Transfer / API Latency | `174.3 KB` / `1056 ms` | **`12.5 KB` (-93%) / `96 ms` (-91%)** |
| `GET /api/v1/review/...` | Gzip Payload Size | `4,770 B` (uncompressed) | **`1,545 B` (`gzip`, -67.6%)** |

### Tests & Verification Performed
- **Frontend Lint (`cd frontend && npm run lint`):** Passed with `✔ No ESLint warnings or errors`.
- **Frontend Production Build (`cd frontend && npm run build`):** Passed cleanly across all 9 routes.
- **Backend Test Suite (`cd backend && npm test`):** All **15 test suites / 126 tests passed** against MongoDB.
- **End-to-End Headless Chrome Verification:** Verified `/dashboard`, `/projects/[id]` lazy tab switching (`Renders & Deliverables`, `Revisions`, `Change Orders`, `Team`), `/review/[token]` mobile responsiveness (`393px` viewport, zero horizontal overflow, images loaded), and zero console errors.

### Remaining Performance Bottlenecks
- **Client-Side Auth Gate on Protected Routes:** `/dashboard` and `/projects/[id]` store JWTs in `localStorage`, so initial HTML renders the loading skeleton until client hydration verifies `/auth/me`; moving session tokens to `HttpOnly` cookies would enable full SSR on authenticated pages in a future release.
- **INP Field Measurement:** Lighthouse lab audits measure Total Blocking Time (TBT) as an INP proxy (`251-460 ms`); real-user INP depends on client hardware when rendering large 4K images or WebGL scenes in `/projects/[id]/editor`.

---

## 8. Feature Completeness, Thumbnail/Watermarking & Gap Resolution Log

- **Thumbnail Generation & Watermarking (`backend/src/services/imageProcessingService.js`, `Asset.js`, `storageService.js`, `deliverableService.js`, `reviewService.js`, `DeliverablePanel.js`):**
  - Added `sharp` image processing and SVG watermark injection to generate downscaled WebP thumbnails (`?variant=thumb`) and tiled preview watermarks on upload and lazy backfill (`ensureVariantsForAsset`). Clean full-resolution assets are preserved for authorized downloads.
  - Updated deliverable grid cards in `DeliverablePanel.js` to load lightweight `?variant=thumb` thumbnails.
- **Public Review Portal Media Support (`ClientReviewPortal.js`, `reviewService.js`, `reviewController.js`, `reviewRoutes.js`):**
  - Dynamically integrated `WalkthroughPlayer`, `PanoramaViewer`, and `BeforeAfterComparison` (streaming `originalAssetId` via `/api/v1/review/:token/deliverables/:deliverableId/original`) alongside pin feedback for `/review/[token]`.
- **Multi-Version Track Approval & Completion (`revisionHelpers.js`, `revisionService.js`, `reviewService.js`):**
  - Added `getLatestDeliverablePerTrack` grouped by `parentDeliverableId || _id` so older `REVISION_REQUESTED` versions no longer block approval or project completion once newer versions are approved.
- **Agreement Locking & Diff Audit History (`Project.js`, `projectService.js`, `projectController.js`, `projectRoutes.js`, `reviewService.js`, `ProjectAgreementCard.js`, `ClientReviewPortal.js`):**
  - Added `lockedAt`, `lockedBy`, `lockedByName`, `clientAccepted`, `clientAcceptedAt`, and `clientAcceptedByName` with `POST /api/v1/projects/:id/agreement/lock` and `POST /api/v1/review/:token/agreement/accept`. Enforced lock immutability for non-admin edits and logged before/after `diff` and `agreementDiff` snapshots in `ActivityLog`.
- **Revision Limit & Deadline Automation (`revisionHelpers.js`, `RevisionRequest.js`, `revisionService.js`, `changeOrderService.js`, `reviewService.js`):**
  - Automatically classifies new revision rounds beyond `includedRevisionRounds` as `ADDITIONAL_WORK` (`exceededIncludedRounds: true`) with configured `extraCameraAnglePrice`; auto-extends `Project.deadline` when `ChangeOrder` items with `deadlineImpactDays > 0` are approved.
- **Security & Validation Fixes (`assetService.js`, `DeliverableUploadModal.js`, `projectService.js`, `StatusTransitionControl.js`, `renderService.js`, `stagingService.js`, `seed.js`):**
  - Enforced `DRAFT`-only asset deletion for non-admins in `assetService.deleteAsset` and aligned upload label to `NEXT_PUBLIC_MAX_UPLOAD_SIZE_MB || 50` MB.
  - Restricted `FIRM_OWNER` from studio-internal transitions in `projectService.updateProjectStatus` and `StatusTransitionControl.js`.
  - Fixed `seed.js` assignment enum (`VISUALIZATION_ARTIST`) and added `assertWorkspaceAccess` to `renderService.js` and `stagingService.js`.
- **Verification:**
  - `cd backend && npm test`: **16 test suites / 137 tests passed** (including `tests/featureCompleteness.test.js`).
  - `cd frontend && npm run lint`: **0 ESLint warnings or errors**.
  - `cd frontend && npm run build`: **Compiled & optimized across all routes** (`/register`, `/review/[token]`, `/projects/[id]`, etc.).

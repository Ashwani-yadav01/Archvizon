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

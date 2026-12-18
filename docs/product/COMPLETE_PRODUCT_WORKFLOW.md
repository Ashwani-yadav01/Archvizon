# Archvizon — Complete Product Workflow

This document traces the end-to-end lifecycle of a visualization project in Archvizon as implemented across the frontend and backend.

```mermaid
flowchart TD
    A["1. Workspace & Account Setup (/register, /login)"] --> B["2. Project & Agreement Creation (/projects/new)"]
    B --> C["3. Brief Submission & PM Triage (SUBMITTED -> UNDER_REVIEW -> ASSIGNED)"]
    C --> D{"Clarification Needed?"}
    D -- Yes --> E["AWAITING_INFORMATION -> Owner Responds -> SUBMITTED"]
    E --> C
    D -- No --> F["4. Production & Deliverable Upload (IN_PROGRESS)"]
    F --> G{"Internal Review Gate?"}
    G -- "PENDING_INTERNAL_REVIEW" --> H["PM Reviews & Releases (READY_FOR_OWNER)"]
    G -- "READY_FOR_OWNER" --> I["5. Client Review (/review/[token] or /projects/[id])"]
    H --> I
    I --> J{"Client Action"}
    J -- "Drops Pin / Requests Revision" --> K["6. PM Classifies Revision (INCLUDED / ADDITIONAL_WORK / STUDIO_CORRECTION)"]
    K -- "INCLUDED or STUDIO_CORRECTION" --> L["Artist Responds & Uploads v2+"]
    K -- "ADDITIONAL_WORK" --> M["7. PM Issues Change Order (AWAITING_APPROVAL)"]
    M --> N{"Client Decision"}
    N -- "APPROVED" --> L
    N -- "REJECTED" --> I
    L --> I
    J -- "Compare v1 vs v2 & Approve" --> O["8. Deliverable APPROVED -> Project COMPLETED"]
```

---

## Stage A: Account and Workspace Setup

1. **Registration (`/register` → `POST /api/v1/auth/register-firm`):**
   - A new user selects either **Visualization Studio** (`accountRole: 'PROJECT_MANAGER'`) or **Client / Developer Firm** (`accountRole: 'FIRM_OWNER'`), enters studio/firm name, organization type, city/country, personal name, email, and password (minimum 8 chars).
   - `authService.registerFirm` creates:
     1. A `Workspace` (`name`, unique `slug`, default `#0284c7` branding, `plan: 'FREE'`, `status: 'ACTIVE'`).
     2. A `User` linked to `workspaceId` (`accountType: 'FIRM'`).
     3. An `Organization` linked to `workspaceId` and `memberIds: [user._id]`.
     4. A JWT containing `userId`, `email`, `role`, `organizationId`, and `workspaceId`.
2. **Login & Password Reset (`/login` → `POST /api/v1/auth/login`):**
   - Authenticates credentials via `bcryptjs`, updates `lastLoginAt`, and returns user + JWT stored in `localStorage` (`archvizon_token`) by `ApiClient`.
   - Password reset uses `POST /api/v1/auth/forgot-password` (generates SHA-256 hashed 1-hour reset token; dispatched by email in `production` or returned in non-production for testing) and `POST /api/v1/auth/reset-password`.
3. **Team Provisioning (`OrganizationWorkspace.js`):**
   - Under the dashboard's **Firm Workspace & Staff** / **Organization Workspaces** tab, the `Organization` owner (or `ADMIN`) can:
     - **Provision a Team Member** (`POST /api/v1/organizations/:id/members/provision`): Directly creates a `VISUALIZATION_ARTIST` or `PROJECT_MANAGER` account inside the same `Workspace` and `Organization`, displaying copyable sign-in credentials.
     - **Invite Existing User** (`POST /api/v1/organizations/:id/members`): Links an already-registered user in the same workspace by email.
     - **Change Member Role / Remove Member** (`PATCH/DELETE /api/v1/organizations/:id/members/:userId`).

---

## Stage B: Project Creation

1. **Create Project & Original Agreement (`/projects/new` → `POST /api/v1/projects`):**
   - Accessible to `FIRM_OWNER`, `PROJECT_MANAGER`, and `ADMIN` (`authorizeFirmLeadership`).
   - Captures:
     - **Project & Client Details:** `name`, `agreement.clientName`, `propertyType` (`RESIDENTIAL`, `COMMERCIAL`, `MIXED_USE`, `HOSPITALITY`, `INDUSTRIAL`, `OTHER`), `location` (`city`, `country`), `deadline`, and `description`.
     - **Original Agreement Baseline:** `currency` (`INR`, `USD`, `EUR`, `GBP`, `AED`), `budget`, `includedRevisionRounds`, `extraCameraAnglePrice`, `agreedDeliverablesSummary`, `majorChangePolicy`, and newline-separated `scopeRules`.
     - **Requested Services:** One or more `ServiceRequest` entries (`CGI_RENDERING`, `VIRTUAL_STAGING`, `VIRTUAL_WALKTHROUGH`).
   - Backend auto-generates a unique `projectCode` (`AV-<timestamp36>-<random>`) and saves the project in `DRAFT` status.
2. **Source Materials & Service Refinement (`/projects/[id]`):**
   - In the **Source Materials** tab (`POST /api/v1/projects/:projectId/assets`), users upload CAD drawings (`.dwg`, `.dxf`, `.rvt`, `.ifc`, `.skp`, `.pln`, `.pdf`), 3D models, archives, or reference images categorized as `SOURCE_FILE` or `REFERENCE_IMAGE`.
   - In the **Agreement & Brief** tab, additional visualization services can be added (`POST /api/v1/projects/:projectId/service-requests`).

---

## Stage C: Agreement Management

- The agreement lives inside `Project.agreement` (`backend/src/models/Project.js`).
- `ProjectAgreementCard` (`frontend/src/components/projects/ProjectAgreementCard.js`) displays the 4-metric summary (`Agreed Budget`, `Included Revisions`, `Extra Angle Rate`, `Agreed Deliverables`), `Major Change Policy`, and numbered `Scope Boundaries & Rules`.
- **Modification Rules:** Any `PROJECT_MANAGER`, `ADMIN`, or owning/same-org `FIRM_OWNER` can edit `agreement` via `PUT /api/v1/projects/:id` as long as `project.status` is neither `COMPLETED` nor `CANCELLED` (an `ADMIN` can edit even then).
- **Auditability:** Updates trigger `ActivityLog` (`action: 'PROJECT_UPDATED'`, `metadata: { updatedFields }`). There is no separate agreement-locking or digital-signature step.

---

## Stage D: Production Intake, Assignment & Deliverable Management

1. **Brief Submission & Triage:**
   - The `FIRM_OWNER` (or PM/Admin) clicks **Submit Brief for Review** (`POST /api/v1/projects/:id/submit`), moving `DRAFT` → `SUBMITTED` (requires at least 1 `ServiceRequest`).
   - In `ManagerDashboard` or `StatusTransitionControl`, the PM moves `SUBMITTED` → `UNDER_REVIEW`, or requests missing info (`UNDER_REVIEW` / `SUBMITTED` → `AWAITING_INFORMATION` with clarification notes). If paused for info, `ClarificationBanner` prompts the Firm Owner to reply (`POST /api/v1/projects/:id/clarification/respond`), returning status to `SUBMITTED`.
2. **Team Assignment (`Team` tab → `POST /api/v1/projects/:projectId/assignments`):**
   - PM, Firm Owner, or Admin assigns one or more `VISUALIZATION_ARTIST`s or `PROJECT_MANAGER`s (optionally scoped to a specific `serviceRequestId`). Assigning when status is `SUBMITTED` or `UNDER_REVIEW` automatically advances the project to `ASSIGNED`.
3. **Uploading Deliverables (`Deliverables` tab):**
   - An assigned `VISUALIZATION_ARTIST` (or `ADMIN`) clicks **Upload Deliverable** (`DeliverableUploadModal` → `POST /api/v1/projects/:projectId/deliverables`).
   - Selects `deliverableType` (`IMAGE_RENDER`, `STAGED_IMAGE`, `WALKTHROUGH_VIDEO`, `PANORAMA_360`, `MODEL_3D`), optional `serviceRequestId`, optional `hostedTourUrl` / camera chapter markers, notes, file, and release status:
     - `PENDING_INTERNAL_REVIEW`: Hidden from `FIRM_OWNER` and `/review/[token]` until a PM reviews and clicks **Release** (`PATCH /api/v1/deliverables/:id/status` → `READY_FOR_OWNER`).
     - `READY_FOR_OWNER`: Immediately visible to client; if project is `IN_PROGRESS` or `INTERNAL_REVIEW`, project transitions to `OWNER_REVIEW`.
4. **Render Versioning (`v1`, `v2`, ...):**
   - Subsequent iterations are uploaded via `POST /api/v1/deliverables/:id/versions`.
   - Backend preserves every prior `Deliverable` and `Asset` record, links new versions to `parentDeliverableId` (the root `v1` deliverable ID), and increments `version = highestVersion + 1`.
   - Users inspect version history in `DeliverableVersionList` (`GET /api/v1/deliverables/:id`) and compare any two image deliverables in `RenderVersionCompareModal` using either an interactive **Split Slider** (`BeforeAfterComparison`) or **Side-by-Side** view.

---

## Stage E: Client Collaboration (Portal & Review Link)

1. **Sharing the Review Link (`ReviewLinkCard.js`):**
   - PM, Admin, or Project Owner clicks **Generate Client Link** (`POST /api/v1/projects/:id/review-link`), generating a 48-character hex `reviewToken` (`reviewLinkEnabled: true`).
   - The link (`/review/<token>`) can be copied, rotated (immediately invalidating the old token), revoked (`DELETE /api/v1/projects/:id/review-link`), or emailed directly via `POST /api/v1/projects/:id/review-link/send`.
2. **Client Experience on `/review/[token]` (`GET /api/v1/review/:token`):**
   - Branded with the studio's `Workspace.branding` (`brandName`, `primaryColor`).
   - Displays 4 commercial summary cards: **Agreed Project Price** (+ Revised Total if Change Orders approved), **Remaining Included Rounds**, **Agreed Deliverables**, and **Extra Scope Rate**.
   - Provides four sections:
     - **Renders & Pin Review:** Version switcher pills, **Compare v1 vs v2**, **Approve Final Render**, **Download High-Res**, and `PinnedRenderViewer` to click directly on the render and drop numbered pins.
     - **Change Orders:** View itemized extra-work proposals (`Base + Extra Work = Revised Total`), add optional response notes, and click **Approve Additional Work** or **Decline**.
     - **Revision Requests & Scope:** Live round counter (`Included`, `Used`, `Remaining`) and full list of revisions with studio scope classifications.
     - **Decision History:** Chronological feed of client-visible `ActivityLog` events.
3. **Authenticated Client Collaboration:**
   - Logged-in `FIRM_OWNER` users can perform the same actions inside `/projects/[id]` across `Renders & Deliverables`, `Revisions`, `Change Orders`, and `Feedback` tabs.

---

## Stage F: Revision Management

1. **Submission:** Client clicks on a render in `PinnedRenderViewer` (recording normalized `pin: { x, y, locationLabel }` as 0–100% coordinates and sequential `pinNumber`) and submits a description via either:
   - `POST /api/v1/deliverables/:deliverableId/revisions` (authenticated `FIRM_OWNER`/`PM`/`ADMIN`), or
   - `POST /api/v1/review/:token/deliverables/:deliverableId/revisions` (public review link).
   - Deliverable `reviewStatus` becomes `REVISION_REQUESTED`; if project status was `OWNER_REVIEW`, project transitions to `REVISION_REQUESTED`.
2. **Studio Scope Classification (`PATCH /api/v1/revisions/:revisionId/assess`):**
   - A `PROJECT_MANAGER` or `ADMIN` opens `RevisionAssessmentModal` and classifies each request:
     - `INCLUDED`: Covered by the original agreement; consumes a revision round (grouped per deliverable version).
     - `ADDITIONAL_WORK`: Out-of-scope request; records `additionalCost`, `deadlineImpactDays`, and `assessmentReason`. Hidden from artists until linked to an `APPROVED` Change Order.
     - `STUDIO_CORRECTION`: Artist/studio mistake; free fix that does **not** consume a client revision round and forces `additionalCost = 0`.
3. **Artist Execution & Response (`PATCH /api/v1/revisions/:revisionId/respond`):**
   - Artists (or PMs/Admins) respond with a resolution note and set revision `status` to `IN_PROGRESS` or `RESOLVED`, then upload `v2+` of the deliverable.

---

## Stage G: Change Orders and Additional Work

1. **Creation (`ChangeOrderPanel.js` → `POST /api/v1/projects/:projectId/change-orders`):**
   - When revisions are assessed as `ADDITIONAL_WORK`, a `PROJECT_MANAGER` or `ADMIN` creates a `ChangeOrder` linking those `revisionRequestIds`, summing `additionalCost` and `deadlineImpactDays` (or overriding them), and setting:
     - `originalProjectPrice = agreement.budget + sum(prior APPROVED ChangeOrders)`
     - `revisedProjectPrice = originalProjectPrice + additionalAmount`
     - `status = 'AWAITING_APPROVAL'`
   - Linked revisions store `changeOrderId`. Client receives an in-app notification and email (if SMTP is configured).
2. **Client Approval / Rejection:**
   - Client responds via `POST /api/v1/change-orders/:changeOrderId/respond` or `POST /api/v1/review/:token/change-orders/:changeOrderId/respond`.
   - On `APPROVED`: Change Order is locked (`respondedAt`, `respondedByName`), assigned artists are notified and unlocked to view/respond to the linked `ADDITIONAL_WORK` revisions, and `commercialSummary.revisedPrice` increases.
   - On `REJECTED`: Recorded in `ActivityLog`; linked extra work remains locked from artists.
   - *(Note: No online payment gateway or invoicing exists in Archvizon.)*

---

## Stage H: Project Completion and Delivery

1. **Deliverable Approval (`POST /api/v1/deliverables/:deliverableId/approve` or `/review/:token/deliverables/:deliverableId/approve`):**
   - Client (`FIRM_OWNER`, `ADMIN`, or `/review/[token]`) approves a released deliverable.
   - Sets `reviewStatus = 'APPROVED'`, `approvedBy`/`approvedByName`, and `approvedAt`.
   - If all non-internal deliverables on the project are `APPROVED` and the project is in `OWNER_REVIEW`, the project automatically transitions to `APPROVED`.
2. **Project Completion (`POST /api/v1/projects/:projectId/complete`):**
   - `PROJECT_MANAGER`, `ADMIN`, or owning `FIRM_OWNER` triggers **Mark Completed** in `StatusTransitionControl`.
   - Backend enforces that the project has at least 1 deliverable, **all** deliverables have `reviewStatus === 'APPROVED'`, and `isValidTransition(project.status, 'COMPLETED')` passes (i.e., project must be in `APPROVED`).
   - Status becomes `COMPLETED` (terminal state), client is notified, and files remain securely downloadable via authenticated `/api/v1/deliverables/:id/download` and active `/api/v1/review/:token/deliverables/:id/download` links.

# Archvizon — User Roles and Permissions

## 1. Implemented Roles

Archvizon defines **four authenticated user roles** in `backend/src/constants/roles.js` (`ROLES`) and `backend/src/models/User.js`, plus **one unauthenticated token-scoped external participant** (the Private Review Link Client Reviewer).

| Role / Actor | Identifier in Code | Typical Real-World Persona | Authentication Method |
|---|---|---|---|
| **Client / Firm Owner** | `FIRM_OWNER` | Real estate developer, architect, or client representative commissioning renders | JWT (`POST /api/v1/auth/login` or `register-firm`) |
| **Project Manager** | `PROJECT_MANAGER` | Studio lead / producer managing agreements, triage, team assignments, scope assessment, and Change Orders | JWT (`login`, `register-firm` with `accountRole: 'PROJECT_MANAGER'`, or provisioned via Organization) |
| **Visualization Artist** | `VISUALIZATION_ARTIST` | 3D modeler / lighting & render artist producing deliverables in Blender, 3ds Max, D5, or Unreal | JWT (`login`, provisioned via `POST /api/v1/organizations/:id/members/provision` or role updated by Admin/Owner) |
| **Administrator** | `ADMIN` | Platform or senior studio administrator with full workspace oversight | JWT (`login` / seeded or role-promoted by existing `ADMIN`) |
| **External Client Reviewer** | *(No `User` record; token-scoped)* | Client stakeholder accessing `/review/[token]` without creating an account | Private 48-char hex `Project.reviewToken` |

> **Important Distinction (`FIRM_OWNER` vs. `PROJECT_MANAGER` on `/register`):**
> On `/register` (`frontend/src/app/register/page.js`), a user can register either as **Visualization Studio** (`accountRole: 'PROJECT_MANAGER'`, default/recommended) or **Client / Developer Firm** (`accountRole: 'FIRM_OWNER'`). Both create an isolated `Workspace` and `Organization` via `authService.registerFirm`. In the `OrganizationWorkspace` UI, a `FIRM_OWNER` or `ADMIN` who owns the `Organization` can also provision `VISUALIZATION_ARTIST` and `PROJECT_MANAGER` team accounts.

---

## 2. Role-by-Role Responsibilities, Access & Restrictions

### A. `FIRM_OWNER` (Client / Firm Owner)
- **Who they are:** The client or commissioning firm representative who owns projects (or belongs to the project's `Organization`).
- **Dashboard:** `FirmDashboard` (`frontend/src/components/dashboard/FirmDashboard.js`) with **Firm Projects** and **Firm Workspace & Staff** tabs.
- **What they can access:**
  - Only projects in their `workspaceId` where `project.ownerId === user._id` OR `project.organizationId === user.organizationId` (`projectService.getProjects`, `getProjectById`).
  - Only deliverables where `reviewStatus !== 'PENDING_INTERNAL_REVIEW'` (`deliverableService.getProjectDeliverables`, `getDeliverableById`, `getDeliverableStreamDetails`).
  - Only public comments (`isInternal: false`).
  - Organization details and team provisioning if they are the `Organization.ownerId`.
- **What actions they can perform:**
  - Create (`DRAFT`), edit, duplicate, rename, submit (`DRAFT`/`AWAITING_INFORMATION` → `SUBMITTED`), and delete (`DRAFT` only) projects.
  - Edit `agreement` fields (while project is not `COMPLETED`/`CANCELLED`), add/update/delete service requests, upload/download/delete source assets (`ASSETS` tab; delete UI shown only in `DRAFT`).
  - Respond to clarification requests (`POST /api/v1/projects/:id/clarification/respond`).
  - Assign/remove team members on their own/org projects (`AssignmentService._canManageProjectTeam`).
  - Generate, rotate, revoke, and email the private client review link (`/projects/:id/review-link`).
  - Submit revision requests and pin annotations (`POST /api/v1/deliverables/:deliverableId/revisions`), approve deliverables (`POST /api/v1/deliverables/:deliverableId/approve`), approve or reject Change Orders (`POST /api/v1/change-orders/:changeOrderId/respond`), and mark an `APPROVED` project `COMPLETED` (`POST /api/v1/projects/:projectId/complete`).
- **Restrictions:**
  - Cannot view `PENDING_INTERNAL_REVIEW` deliverables or `isInternal: true` comments.
  - Cannot upload deliverables (`403`) or release internal drafts (`403`).
  - Cannot classify revisions (`assessRevision`, `403`) or create Change Orders (`createChangeOrder`, `403`).
  - Cannot list/access projects belonging to other owners/organizations or other workspaces (`403`).
  - Cannot post internal comments (`commentService.addComment` forces `finalIsInternal = false`).

---

### B. `PROJECT_MANAGER` (Studio Lead / Production Manager)
- **Who they are:** The visualization studio manager responsible for intake triage, agreements, team allocation, QA gatekeeping, revision scope classification, and Change Order proposals.
- **Dashboard:** `ManagerDashboard` (`frontend/src/components/dashboard/ManagerDashboard.js`) with **Production Pipeline**, **Production Analytics**, and **Organization Workspaces** tabs.
- **What they can access:**
  - All projects in their `workspaceId` (if `user.organizationId` is set, scoped to matching `organizationId` or assigned projects; if `user.organizationId` is null, all projects in their `workspaceId`).
  - All deliverables (including `PENDING_INTERNAL_REVIEW` drafts), all revisions, all Change Orders, all comments (including `isInternal: true`), and analytics (including artist velocity).
- **What actions they can perform:**
  - Create and update projects and project `agreement`s; duplicate and submit projects.
  - Triage briefs, transition project statuses (`PATCH /api/v1/projects/:id/status`), and request clarification (`AWAITING_INFORMATION`).
  - Assign and remove `VISUALIZATION_ARTIST`s and `PROJECT_MANAGER`s (`POST/DELETE /api/v1/projects/:projectId/assignments`).
  - Release internal deliverable drafts to clients (`PATCH /api/v1/deliverables/:id/status` → `READY_FOR_OWNER`).
  - Classify revision requests (`PATCH /api/v1/revisions/:revisionId/assess` as `INCLUDED`, `ADDITIONAL_WORK`, or `STUDIO_CORRECTION`).
  - Create Change Orders (`POST /api/v1/projects/:projectId/change-orders`).
  - Submit or respond to revision requests, post internal or external comments, manage review links, and mark `APPROVED` projects `COMPLETED`.
- **Restrictions:**
  - **Cannot upload deliverables or new deliverable versions** (`deliverableService._verifyProjectAccess` explicitly blocks `FIRM_OWNER` and `PROJECT_MANAGER` with `403: Only assigned Visualization Artists can upload project deliverables`—note `ADMIN` is permitted by `deliverableService`).
  - **Cannot approve or reject Change Orders** (`changeOrderService.respondToChangeOrder` restricts decisions to project owner, same-org user, or `ADMIN`).
  - **Cannot approve deliverables** (`revisionService.approveDeliverable` restricts approval to project `ownerId` or `ADMIN`).
  - Cannot change user roles globally (`PATCH /api/v1/users/:id/role`) or suspend/activate users (`PATCH /api/v1/users/:id/status`)—those are `ADMIN`-only.
  - Cannot access projects or users in another `Workspace` (`403`).

---

### C. `VISUALIZATION_ARTIST` (3D / Render Artist)
- **Who they are:** The production artist creating visual renders, staged images, or walkthroughs in external software and uploading versions into Archvizon.
- **Dashboard:** `ArtistDashboard` (`frontend/src/components/dashboard/ArtistDashboard.js`) showing assigned projects and task counts.
- **What they can access:**
  - **Only projects explicitly assigned to them** via an `Assignment` record (`Assignment.exists({ projectId, assignedTo: userId })`) within their `workspaceId`.
  - Source assets, deliverables (including internal drafts), external & internal comments, and team assignments for assigned projects.
  - **Revision filtering rule:** Artists only see revisions where `assessment !== 'ADDITIONAL_WORK'` OR the linked `ChangeOrder` has `status === 'APPROVED'`.
- **What actions they can perform:**
  - Upload initial deliverables (`POST /api/v1/projects/:projectId/deliverables`) and new iterations (`POST /api/v1/deliverables/:id/versions`) on assigned projects.
  - Respond to eligible revisions (`PATCH /api/v1/revisions/:revisionId/respond`).
  - Post internal or client-visible comments (`POST /api/v1/projects/:projectId/comments`).
  - Use legacy/de-scoped endpoints if called directly (3D scene edits, staging jobs, render jobs) on assigned projects.
- **Restrictions:**
  - **Hidden commercial data:** `GET /api/v1/projects/:id` returns `changeOrders: []` for artists, `GET /api/v1/projects/:projectId/change-orders` returns `403`, and the `Change Orders` tab is hidden in the frontend.
  - **Blocked on unapproved extra work:** Cannot view or respond to `ADDITIONAL_WORK` revisions until the client approves the linked `ChangeOrder` (`403`).
  - Cannot create projects (`authorizeFirmLeadership`), delete projects, edit agreements, assign team members, assess revisions, approve deliverables, or complete projects.

---

### D. `ADMIN` (Studio / Platform Administrator)
- **Who they are:** Highest-privilege operational account.
- **Dashboard:** `AdminDashboard` (`frontend/src/components/dashboard/AdminDashboard.js`) with **User Directory & RBAC**, **Platform Projects Oversight**, and **Platform Health** (`/api/v1/health`).
- **What they can access:**
  - If `user.workspaceId` is set, scoped to that `workspaceId` via `assertWorkspaceAccess` and `userController.listUsers` / `projectService.getProjects`. If `user.workspaceId` is `null` (system-wide admin), `assertWorkspaceAccess` grants cross-workspace access to projects/users.
- **What actions they can perform:**
  - All `PROJECT_MANAGER` actions, **plus**:
  - Update user roles (`PATCH /api/v1/users/:id/role`) and account statuses (`ACTIVE`, `SUSPENDED`, `PENDING` via `PATCH /api/v1/users/:id/status`).
  - Upload deliverables (permitted in `deliverableService`), approve deliverables, respond to Change Orders, delete any comment, and delete projects in any status (`projectService.deleteProject`).
- **Restrictions:**
  - Still blocked by `assertWorkspaceAccess` if bound to a `workspaceId` and attempting to access another workspace's resources (`403`).

---

### E. Private Review Link Client Reviewer (Unauthenticated Token Scope)
- **Who they are:** External client accessing `/review/[token]`.
- **What they can access (`GET /api/v1/review/:token`):**
  - Workspace branding (`name`, `slug`, `branding`), project summary & `agreement`, `commercialSummary`, deliverables where `reviewStatus !== 'PENDING_INTERNAL_REVIEW'`, revision requests, `changeOrders`, public comments (`isInternal: false`), and client-safe `ActivityLog` entries.
- **What actions they can perform:**
  - Preview and download released deliverables (`GET /api/v1/review/:token/deliverables/:deliverableId/preview|download`).
  - Submit pinned or unpinned revision requests (`POST /api/v1/review/:token/deliverables/:deliverableId/revisions`).
  - Approve or reject pending Change Orders (`POST /api/v1/review/:token/change-orders/:changeOrderId/respond`).
  - Approve final deliverables (`POST /api/v1/review/:token/deliverables/:deliverableId/approve`).
- **Restrictions:**
  - Cannot view `PENDING_INTERNAL_REVIEW` drafts, `isInternal: true` comments, internal team assignments, or source CAD assets.
  - Access terminates immediately if `reviewLinkEnabled` is set to `false` (revoked) or `reviewToken` is rotated.

---

## 3. Permissions Matrix

| Capability | `FIRM_OWNER` | `PROJECT_MANAGER` | `VISUALIZATION_ARTIST` | `ADMIN` | `/review/[token]` |
|---|:---:|:---:|:---:|:---:|:---:|
| Create Project & Agreement | Own/Org | Yes | No (`403`) | Yes | No |
| Edit Project & Agreement | Own/Org | Yes | No (`403`) | Yes | No |
| Submit `DRAFT` Brief | Own | Yes | No (`403`) | Yes | No |
| Manage Team Assignments | Own/Org | Yes | No (`403`) | Yes | No |
| Upload Deliverables / Versions | No (`403`) | No (`403`) | Assigned Only | Yes | No |
| Release Internal Drafts | No (`403`) | Yes | Assigned* | Yes | No |
| View `PENDING_INTERNAL_REVIEW` | No (`403`) | Yes | Assigned | Yes | No |
| Submit Revision / Image Pin | Own | Yes | No (`403`) | Yes | Active Token |
| Classify Revision (`assess`) | No (`403`) | Yes | No (`403`) | Yes | No |
| Create Change Order | No (`403`) | Yes | No (`403`) | Yes | No |
| View Change Orders | Own/Org | Yes | No (`403`/hidden) | Yes | Active Token |
| Approve / Reject Change Order | Own/Org | No (`403`) | No (`403`) | Yes | Active Token |
| Respond to Revision | No (`403`) | Yes | Assigned + Approved CO | Yes | No |
| Approve Deliverable | Own | No (`403`) | No (`403`) | Yes | Active Token |
| Complete Project | Own/Org | Yes | No (`403`) | Yes | No |
| Manage Global User Roles/Status | No (`403`) | No (`403`) | No (`403`) | Yes | No |

*\*Note: `deliverableService._verifyProjectAccess(user, projectId, 'MANAGE')` blocks `FIRM_OWNER`, allows `PROJECT_MANAGER` and `ADMIN`, and checks `Assignment.exists` for `VISUALIZATION_ARTIST`, though in the UI (`projects/[id]/page.js`) `canManage` is only passed as `true` for `PROJECT_MANAGER` and `ADMIN`.*

---

## 4. How Permissions Are Enforced in the Backend

Archvizon enforces authorization in **three layers** rather than relying on frontend UI hiding:

1. **Authentication Middleware (`backend/src/middleware/auth.js` → `authenticate`):**
   - Extracts JWT from `Authorization: Bearer <token>` or `?token=` query parameter (used for `<img>`/`<video>` preview URLs).
   - Verifies signature with `verifyToken`, loads the `User` from MongoDB, rejects non-`ACTIVE` users (`403`), and rejects users whose `Workspace.status === 'SUSPENDED'` (`403`).
   - Attaches `req.user` and `req.workspaceId`.
2. **Route-Level RBAC (`backend/src/middleware/rbac.js`):**
   - `authorize(...allowedRoles)` and `authorizeFirmLeadership` (`FIRM_OWNER`, `PROJECT_MANAGER`, `ADMIN`) gate endpoints such as `POST /api/v1/projects`, `GET /api/v1/users`, `PATCH /api/v1/users/:id/role`, and `POST /api/v1/projects/:projectId/complete`.
3. **Service-Layer Resource & Tenant Enforcement:**
   - **Workspace Isolation (`assertWorkspaceAccess` in `backend/src/utils/workspaceAccess.js`):** Verifies `user.workspaceId === resource.workspaceId` on every project, deliverable, asset, revision, change order, assignment, comment, organization, and user lookup (`403` on mismatch).
   - **Relationship Checks:** Services check `project.ownerId`, `user.organizationId === project.organizationId`, and `Assignment.exists({ projectId, assignedTo: userId })` before returning records or mutating state.
   - **Identity Derivation:** `uploadedBy`, `requestedBy`, `assessedBy`, `createdBy`, `respondedBy`, `approvedBy`, and `authorId` are always derived from `req.user` (or `null` + `clientName` on token-scoped review actions), never trusted from client role claims.

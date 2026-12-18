# Archvizon — Business Logic & Domain Rules

This document specifies all domain concepts, calculations, state machines, and authorization rules enforced in the Archvizon codebase.

---

## 1. Core Concept Distinctions

Archvizon strictly separates four entities that are often conflated in informal studio workflows:

| Concept | Database Model | What It Represents | Key Rule |
|---|---|---|---|
| **Deliverable Version** | `Deliverable` (`version: 1, 2, ...`, `parentDeliverableId`) | A concrete file/output uploaded by an artist (`v1`, `v2`, ...) along a deliverable track. | Prior versions are never overwritten; each version points to its own `Asset` and tracks its own `reviewStatus`. |
| **Revision Request** | `RevisionRequest` | A single requested change on a specific `deliverableId`, optionally anchored to an image pin `(x, y, locationLabel)` with a `pinNumber`. | Classified individually (`PENDING`, `INCLUDED`, `ADDITIONAL_WORK`, `STUDIO_CORRECTION`). |
| **Revision Round** | Derived metric in `computeCommercialSummary` (`usedRevisionRounds`) | One review cycle on a deliverable version. Multiple pins on the *same* `deliverableId` constitute **one** round. | Only `INCLUDED` and `PENDING` requests consume a round; `STUDIO_CORRECTION` and `ADDITIONAL_WORK` do **not** consume included rounds. |
| **Change Order** | `ChangeOrder` | A formal commercial proposal for out-of-scope work (`Original + Additional = Revised Total`) linking one or more `RevisionRequest` IDs. | Must reach `APPROVED` before artists can see or execute linked `ADDITIONAL_WORK` revisions. |

---

## 2. Agreements & Commercial Summary Logic

Implemented in `Project` (`backend/src/models/Project.js`), `ProjectService._normalizeAgreement` (`backend/src/services/projectService.js`), and `computeCommercialSummary` (`backend/src/utils/commercialSummary.js`).

### Agreement Fields (`Project.agreement`)
- `budget` (Number, ≥ 0, default `0`)
- `currency` (`INR`, `USD`, `EUR`, `GBP`, `AED`; default `INR`)
- `agreedDeliverablesSummary` (String)
- `includedRevisionRounds` (Integer, ≥ 0, default `2`)
- `extraCameraAnglePrice` (Number, ≥ 0, default `0`)
- `majorChangePolicy` (String)
- `scopeRules` (`String[]`, parsed from array or newline-separated text)
- `clientName` (String)
- `agreedAt` (Date; auto-set when `budget > 0` or `agreedDeliverablesSummary` is non-empty)

### Commercial Summary Calculation (`computeCommercialSummary`)
Given `(project, revisions, changeOrders)`:

1. **Revision Round Counting:**
   - Iterates through all `revisions` on the project:
     - If `assessment === 'STUDIO_CORRECTION'`: increments `counts.studioCorrection`; **does not add to `roundKeys`**.
     - If `assessment === 'ADDITIONAL_WORK'`: increments `counts.additionalWork`; **does not add to `roundKeys`**.
     - If `assessment === 'INCLUDED'`: increments `counts.included` and adds `deliverableId` to `roundKeys` (`Set`).
     - If `assessment === 'PENDING'` (or unset): increments `counts.pending` and adds `deliverableId` to `roundKeys` (`Set`).
   - `usedRevisionRounds = roundKeys.size`
   - `remainingRevisionRounds = Math.max(0, includedRevisionRounds - usedRevisionRounds)`

2. **Pricing & Timeline Calculations:**
   - `originalPrice = Number(agreement.budget || 0)`
   - For each `ChangeOrder`:
     - If `status === 'APPROVED'`: adds `additionalAmount` to `approvedAdditionalAmount` and `deadlineImpactDays` to `totalDeadlineImpactDays`.
     - If `status === 'AWAITING_APPROVAL'`: adds `additionalAmount` to `pendingAdditionalAmount`.
     - `REJECTED` Change Orders add `0`.
   - `revisedPrice = originalPrice + approvedAdditionalAmount`

3. **Limit Exceedance Behavior:**
   - Reaching `remainingRevisionRounds === 0` does **not** automatically block clients from submitting new revision requests or automatically convert them to `ADDITIONAL_WORK`.
   - Instead, the studio `PROJECT_MANAGER` or `ADMIN` sees `0` rounds left, manually classifies excess requests as `ADDITIONAL_WORK` via `assessRevision`, sets `additionalCost` (defaulting in the UI modal to `extraCameraAnglePrice` if set), and issues a `ChangeOrder`.

---

## 3. Revision Lifecycle & Classification Rules

Implemented in `backend/src/services/revisionService.js` and `backend/src/services/reviewService.js`.

| Rule | Exact Behavior in Code | Where Enforced |
|---|---|---|
| **Pin Coordinate Validation** | Optional `pin: { x, y, locationLabel }`. If `x` and `y` are provided, both must be numeric between `0` and `100` (rounded to 2 decimals). `pinNumber` = existing pinned revisions on that `deliverableId` + `1`. | `revisionService.requestRevision`, `reviewService.submitRevisionViaToken` |
| **Internal Draft Protection** | `FIRM_OWNER` cannot request revisions on `PENDING_INTERNAL_REVIEW` deliverables (`400`). Public `/review/:token` excludes `PENDING_INTERNAL_REVIEW` deliverables (`404`). | `revisionService.requestRevision`, `reviewService.submitRevisionViaToken` |
| **Automatic Status Side Effects** | Creating a revision sets `deliverable.reviewStatus = 'REVISION_REQUESTED'`. If `project.status === 'OWNER_REVIEW'`, advances project to `REVISION_REQUESTED`. | `revisionService.requestRevision`, `reviewService.submitRevisionViaToken` |
| **Assessment Authorization** | Only `PROJECT_MANAGER` or `ADMIN` can assess revisions. Valid values: `INCLUDED`, `ADDITIONAL_WORK`, `STUDIO_CORRECTION`. | `revisionService.assessRevision` |
| **Cost Normalization** | If `assessment !== 'ADDITIONAL_WORK'`, backend forces `additionalCost = 0`. Non-negative validation on `additionalCost` and `deadlineImpactDays`. | `revisionService.assessRevision` |
| **Artist Scope Gating** | `VISUALIZATION_ARTIST` only sees `ADDITIONAL_WORK` revisions if `changeOrderId.status === 'APPROVED'` (or `changeOrder.revisionRequestIds` contains the revision on an `APPROVED` CO). Calling `respondToRevision` on unapproved `ADDITIONAL_WORK` returns `403`. | `projectService.getProjectById`, `revisionService.getDeliverableRevisions`, `revisionService.getProjectRevisions`, `revisionService.respondToRevision` |

---

## 4. Change Order Rules

Implemented in `backend/src/services/changeOrderService.js` and `backend/src/services/reviewService.js`.

- **Who can create:** Only `PROJECT_MANAGER` or `ADMIN`.
- **Pricing snapshot:** `originalProjectPrice = Number(agreement.budget || 0) + sum(prior APPROVED ChangeOrders' additionalAmount)`. `revisedProjectPrice = originalProjectPrice + additionalAmount`.
- **Revision linking:** Selected `revisionRequestIds` belonging to the project are stored on the Change Order, and each linked `RevisionRequest.changeOrderId` is updated to point to the Change Order.
- **Immutability after decision:** A Change Order can only be responded to while `status === 'AWAITING_APPROVAL'`. Once `APPROVED` or `REJECTED`, any further decision returns `400`.
- **Who can approve/decline:** Owning `FIRM_OWNER`, same-org user, `ADMIN`, or anyone holding an active `/review/:token`. (`PROJECT_MANAGER` and `VISUALIZATION_ARTIST` are blocked with `403`.)
- **Accepted decision values:** `'APPROVE'` / `'APPROVED'` → `'APPROVED'`; `'REJECT'` / `'REJECTED'` / `'DECLINE'` / `'DECLINED'` → `'REJECTED'`.

---

## 5. Deliverable Versioning & Approval Rules

Implemented in `backend/src/services/deliverableService.js` and `backend/src/services/revisionService.js`.

- **Supported types:** `IMAGE_RENDER`, `STAGED_IMAGE`, `WALKTHROUGH_VIDEO`, `PANORAMA_360`, `MODEL_3D`.
- **Upload permission:** Only assigned `VISUALIZATION_ARTIST` or `ADMIN` can upload (`FIRM_OWNER` and `PROJECT_MANAGER` receive `403`).
- **Release permission:** Only `PROJECT_MANAGER`, `ADMIN`, or assigned `VISUALIZATION_ARTIST` (in backend `'MANAGE'` check) can call `PATCH /api/v1/deliverables/:id/status`; `FIRM_OWNER` receives `403`. Setting `reviewStatus` to `READY_FOR_OWNER` or `APPROVED` updates the underlying `Asset.visibility` to `'OWNER_VISIBLE'` and advances `IN_PROGRESS` / `INTERNAL_REVIEW` projects to `OWNER_REVIEW`.
- **Version lineage:** `uploadNewVersion` sets `rootId = previousDeliverable.parentDeliverableId || previousDeliverable._id` and assigns `version = highestVersionInTrack + 1`.
- **Approval & completion coupling (Important Implementation Behavior):**
  - Approving a deliverable sets its `reviewStatus = 'APPROVED'`, `approvedBy`/`approvedByName`, and `approvedAt`.
  - Both `approveDeliverable` and `approveDeliverableViaToken` check whether **all** non-internal `Deliverable` documents on the project have `reviewStatus === 'APPROVED'` before transitioning `OWNER_REVIEW` → `APPROVED`.
  - `completeProject` checks that the project has `>= 1` deliverable and **zero** deliverables with `reviewStatus !== 'APPROVED'`. Because older versions (e.g., `v1` in `REVISION_REQUESTED`) remain in the `Deliverable` collection alongside `v2` (`APPROVED`), older versions on a multi-version track also count in that check unless explicitly approved.

---

## 6. Project Status Lifecycle & State Machine

Defined centrally in `backend/src/constants/projectStatuses.js` (`ALLOWED_TRANSITIONS`) and enforced by `isValidTransition`:

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> SUBMITTED
    DRAFT --> CANCELLED
    SUBMITTED --> UNDER_REVIEW
    SUBMITTED --> AWAITING_INFORMATION
    SUBMITTED --> CANCELLED
    UNDER_REVIEW --> AWAITING_INFORMATION
    UNDER_REVIEW --> ASSIGNED
    UNDER_REVIEW --> CANCELLED
    AWAITING_INFORMATION --> SUBMITTED
    AWAITING_INFORMATION --> UNDER_REVIEW
    AWAITING_INFORMATION --> CANCELLED
    ASSIGNED --> IN_PROGRESS
    ASSIGNED --> CANCELLED
    IN_PROGRESS --> INTERNAL_REVIEW
    IN_PROGRESS --> OWNER_REVIEW
    IN_PROGRESS --> CANCELLED
    INTERNAL_REVIEW --> IN_PROGRESS
    INTERNAL_REVIEW --> OWNER_REVIEW
    INTERNAL_REVIEW --> CANCELLED
    OWNER_REVIEW --> REVISION_REQUESTED
    OWNER_REVIEW --> APPROVED
    OWNER_REVIEW --> CANCELLED
    REVISION_REQUESTED --> IN_PROGRESS
    REVISION_REQUESTED --> INTERNAL_REVIEW
    REVISION_REQUESTED --> CANCELLED
    APPROVED --> COMPLETED
    APPROVED --> CANCELLED
    COMPLETED --> [*]
    CANCELLED --> [*]
```

### Automatic Transitions vs. Manual Transitions
- **Manual transitions:** `PATCH /api/v1/projects/:id/status` validates `isValidTransition(project.status, status)`. Note: `projectService.updateProjectStatus` permits `ADMIN`, `PROJECT_MANAGER`, and owning/same-org `FIRM_OWNER` to trigger valid transitions (no per-role transition matrix inside `updateProjectStatus`).
- **Automatic transitions:**
  - `submitProject`: `DRAFT` or `AWAITING_INFORMATION` → `SUBMITTED` (requires `>= 1` `ServiceRequest`).
  - `respondToClarification`: `AWAITING_INFORMATION` → `SUBMITTED`.
  - `assignTeamMember`: `SUBMITTED` or `UNDER_REVIEW` → `ASSIGNED`.
  - `uploadDeliverable` / `uploadNewVersion` / `updateDeliverableStatus` (when `READY_FOR_OWNER`): `IN_PROGRESS` / `INTERNAL_REVIEW` / `REVISION_REQUESTED` → `OWNER_REVIEW`.
  - `requestRevision` / `submitRevisionViaToken`: `OWNER_REVIEW` → `REVISION_REQUESTED`.
  - `approveDeliverable` / `approveDeliverableViaToken` (when all non-internal deliverables approved): `OWNER_REVIEW` → `APPROVED`.
  - `completeProject`: `APPROVED` → `COMPLETED` (requires `>= 1` deliverable and all deliverables `APPROVED`).

---

## 7. Multi-Tenancy, Ownership & File Access Rules

- **Workspace Isolation (`assertWorkspaceAccess`):** Every `Project`, `Organization`, `User`, `Deliverable`, `Asset`, `RevisionRequest`, `ChangeOrder`, `Comment`, and `ActivityLog` carries `workspaceId`. Cross-workspace access throws `403`. Suspended workspaces (`Workspace.status === 'SUSPENDED'`) block authentication in `authenticate` middleware (`403`).
- **Project Deletion:** `deleteProject` deletes associated `Asset` files/records and `ServiceRequest`s, and is restricted to `DRAFT` status for `FIRM_OWNER` / `PROJECT_MANAGER` (any status for `ADMIN`). Note: UI hides delete past `DRAFT`.
- **File Upload & Access Rules:**
  - `upload.js` restricts extensions to images (`.jpg`, `.jpeg`, `.png`, `.webp`, `.bmp`, `.tiff`), CAD/docs (`.pdf`, `.dwg`, `.dxf`, `.rvt`, `.ifc`, `.skp`, `.pln`), 3D models (`.obj`, `.fbx`, `.blend`, `.3ds`, `.max`, `.dae`, `.gltf`, `.glb`), archives (`.zip`, `.rar`, `.7z`), and videos (`.mp4`, `.mov`, `.avi`, `.mkv`), up to `MAX_UPLOAD_SIZE_MB` (default `50` MB—note the UI label in `DeliverableUploadModal.js` displays `"up to 500MB"`, which is a UI/backend mismatch).
  - `/uploads/projects` is **not** served statically; project assets and deliverables are streamed only through authenticated endpoints (`/api/v1/assets/:id/download`, `/api/v1/deliverables/:id/preview|download`) or validated review tokens (`/api/v1/review/:token/deliverables/:deliverableId/preview|download`).

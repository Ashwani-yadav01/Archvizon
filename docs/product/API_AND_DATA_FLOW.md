# Archvizon — API Reference & End-to-End Data Flows

All API endpoints are mounted under `/api/v1` (`backend/src/routes/index.js`).
Standard response envelope (`backend/src/utils/response.js`):
- Success: `{ "success": true, "message": "...", "data": { ... } }`
- Error: `{ "success": false, "message": "...", "errors": [ ... ] }`

---

## 1. API Endpoint Inventory

### Health & Auth
| Method & Path | Auth / Role | Controller → Service |
|---|---|---|
| `GET /api/v1/health` | Public | Inline in `routes/index.js` (returns `status`, `database`, `storageProvider`, `emailConfigured`) |
| `POST /api/v1/auth/register-firm` | Public + `authLimiter` + `registerFirmValidator` | `authController.registerFirm` → `authService.registerFirm` |
| `POST /api/v1/auth/login` | Public + `authLimiter` + `loginValidator` | `authController.login` → `authService.login` |
| `GET /api/v1/auth/me` | `authenticate` | `authController.getCurrentUser` → `authService.getProfile` |
| `PUT /api/v1/auth/profile` | `authenticate` | `authController.updateProfile` → `authService.updateProfile` |
| `POST /api/v1/auth/forgot-password` | Public + `authLimiter` | `authController.forgotPassword` → `authService.forgotPassword` |
| `POST /api/v1/auth/reset-password` | Public + `authLimiter` | `authController.resetPassword` → `authService.resetPassword` |

### Users & Organizations
| Method & Path | Auth / Role | Controller → Service |
|---|---|---|
| `GET /api/v1/users` | `authenticate` + `authorizeFirmLeadership` | `userController.listUsers` → `userService.listUsers` |
| `GET /api/v1/users/:id` | `authenticate` + `authorizeFirmLeadership` | `userController.getUserById` → `userService.getUserById` |
| `PATCH /api/v1/users/:id/role` | `authenticate` + `authorize(ADMIN)` | `userController.updateUserRole` → `userService.updateUserRole` |
| `PATCH /api/v1/users/:id/status` | `authenticate` + `authorize(ADMIN)` | `userController.updateUserStatus` → `userService.updateUserStatus` |
| `POST /api/v1/organizations` | `authenticate` | `organizationController.createOrganization` → `organizationService.createOrganization` |
| `GET /api/v1/organizations/me` | `authenticate` | `organizationController.getMyOrganization` → `organizationService.getMyOrganization` |
| `PUT /api/v1/organizations/:id` | `authenticate` | `organizationController.updateOrganization` → `organizationService.updateOrganization` |
| `POST /api/v1/organizations/:id/members` | `authenticate` | `organizationController.addMember` → `organizationService.addMember` |
| `POST /api/v1/organizations/:id/members/provision` | `authenticate` | `organizationController.provisionMember` → `organizationService.provisionMember` |
| `PATCH /api/v1/organizations/:id/members/:userId/role` | `authenticate` | `organizationController.updateMemberRole` → `organizationService.updateMemberRole` |
| `DELETE /api/v1/organizations/:id/members/:userId` | `authenticate` | `organizationController.removeMember` → `organizationService.removeMember` |

### Projects, Services, Assets, Assignments & Comments
| Method & Path | Auth / Role | Controller → Service |
|---|---|---|
| `GET /api/v1/projects` | `authenticate` | `projectController.getProjects` → `projectService.getProjects` |
| `POST /api/v1/projects` | `authenticate` + `authorizeFirmLeadership` + `validateCreateProject` | `projectController.createProject` → `projectService.createProject` |
| `GET /api/v1/projects/:id` | `authenticate` | `projectController.getProjectById` → `projectService.getProjectById` |
| `PUT /api/v1/projects/:id` | `authenticate` + `validateUpdateProject` | `projectController.updateProject` → `projectService.updateProject` |
| `DELETE /api/v1/projects/:id` | `authenticate` | `projectController.deleteProject` → `projectService.deleteProject` |
| `POST /api/v1/projects/:id/submit` | `authenticate` | `projectController.submitProject` → `projectService.submitProject` |
| `POST /api/v1/projects/:id/duplicate` | `authenticate` | `projectController.duplicateProject` → `projectService.duplicateProject` |
| `PATCH /api/v1/projects/:id/thumbnail` | `authenticate` | `projectController.updateThumbnail` → `projectService.updateThumbnail` |
| `PATCH /api/v1/projects/:id/status` | `authenticate` | `projectController.updateProjectStatus` → `projectService.updateProjectStatus` |
| `POST /api/v1/projects/:id/clarification/respond` | `authenticate` | `projectController.respondToClarification` → `projectService.respondToClarification` |
| `POST /api/v1/projects/:id/review-link` | `authenticate` | `projectController.generateReviewLink` → `projectService.generateReviewLink` |
| `DELETE /api/v1/projects/:id/review-link` | `authenticate` | `projectController.revokeReviewLink` → `projectService.revokeReviewLink` |
| `POST /api/v1/projects/:id/review-link/send` | `authenticate` | `projectController.sendReviewLinkEmail` → `projectService.sendReviewLinkEmail` |
| `GET/POST /api/v1/projects/:projectId/service-requests` | `authenticate` | `serviceRequestController` → `serviceRequestService` |
| `PUT/DELETE /api/v1/projects/:projectId/service-requests/:serviceId` | `authenticate` | `serviceRequestController` → `serviceRequestService` |
| `GET/POST /api/v1/projects/:projectId/assets` | `authenticate` (`upload.single('file')`) | `assetController` → `assetService` |
| `DELETE /api/v1/projects/:projectId/assets/:assetId` | `authenticate` | `assetController.deleteAsset` → `assetService.deleteAsset` |
| `GET /api/v1/assets/:id/download` | `authenticate` | `assetController.downloadAsset` → `assetService.getAssetForDownload` |
| `GET /api/v1/projects/:projectId/assignments` | `authenticate` | `assignmentController.getProjectAssignments` → `assignmentService` |
| `POST /api/v1/projects/:projectId/assignments` | `authenticate` + `authorizeFirmLeadership` | `assignmentController.assignTeamMember` → `assignmentService` |
| `DELETE /api/v1/projects/:projectId/assignments/:assignmentId` | `authenticate` + `authorizeFirmLeadership` | `assignmentController.removeAssignment` → `assignmentService` |
| `GET/POST /api/v1/projects/:projectId/comments` | `authenticate` | `commentController` → `commentService` |
| `DELETE /api/v1/comments/:commentId` | `authenticate` | `commentController.deleteComment` → `commentService.deleteComment` |

### Deliverables, Revisions, Change Orders & Public Review Portal
| Method & Path | Auth / Role | Controller → Service |
|---|---|---|
| `GET/POST /api/v1/projects/:projectId/deliverables` | `authenticate` (`upload.single('file')`) | `deliverableController` → `deliverableService` |
| `GET /api/v1/deliverables/:id` | `authenticate` | `deliverableController.getDeliverableById` → `deliverableService.getDeliverableById` |
| `POST /api/v1/deliverables/:id/versions` | `authenticate` (`upload.single('file')`) | `deliverableController.uploadNewVersion` → `deliverableService.uploadNewVersion` |
| `PATCH /api/v1/deliverables/:id/status` | `authenticate` | `deliverableController.updateDeliverableStatus` → `deliverableService.updateDeliverableStatus` |
| `GET /api/v1/deliverables/:id/preview` | `authenticate` | `deliverableController.previewDeliverable` → `deliverableService.getDeliverableStreamDetails` |
| `GET /api/v1/deliverables/:id/download` | `authenticate` | `deliverableController.downloadDeliverable` → `deliverableService.getDeliverableStreamDetails` |
| `POST/GET /api/v1/deliverables/:deliverableId/revisions` | `authenticate` | `revisionController` → `revisionService` |
| `GET /api/v1/projects/:projectId/revisions` | `authenticate` | `revisionController.getProjectRevisions` → `revisionService.getProjectRevisions` |
| `PATCH /api/v1/revisions/:revisionId/assess` | `authenticate` | `revisionController.assessRevision` → `revisionService.assessRevision` |
| `PATCH /api/v1/revisions/:revisionId/respond` | `authenticate` | `revisionController.respondToRevision` → `revisionService.respondToRevision` |
| `POST /api/v1/deliverables/:deliverableId/approve` | `authenticate` | `revisionController.approveDeliverable` → `revisionService.approveDeliverable` |
| `POST /api/v1/projects/:projectId/complete` | `authenticate` + `authorizeFirmLeadership` | `revisionController.completeProject` → `revisionService.completeProject` |
| `GET/POST /api/v1/projects/:projectId/change-orders` | `authenticate` | `changeOrderController` → `changeOrderService` |
| `POST /api/v1/change-orders/:changeOrderId/respond` | `authenticate` | `changeOrderController.respondToChangeOrder` → `changeOrderService.respondToChangeOrder` |
| `GET /api/v1/review/:token` | `reviewLimiter` + Private `reviewToken` | `reviewController.getReviewPortal` → `reviewService.getReviewPortalData` |
| `GET /api/v1/review/:token/deliverables/:deliverableId/preview` | `reviewLimiter` + Private `reviewToken` | `reviewController.previewDeliverable` → `reviewService.getReviewDeliverableStream` |
| `GET /api/v1/review/:token/deliverables/:deliverableId/download` | `reviewLimiter` + Private `reviewToken` | `reviewController.downloadDeliverable` → `reviewService.getReviewDeliverableStream` |
| `POST /api/v1/review/:token/deliverables/:deliverableId/revisions` | `reviewLimiter` + Private `reviewToken` | `reviewController.submitRevision` → `reviewService.submitRevisionViaToken` |
| `POST /api/v1/review/:token/deliverables/:deliverableId/approve` | `reviewLimiter` + Private `reviewToken` | `reviewController.approveDeliverable` → `reviewService.approveDeliverableViaToken` |
| `POST /api/v1/review/:token/change-orders/:changeOrderId/respond` | `reviewLimiter` + Private `reviewToken` | `reviewController.respondToChangeOrder` → `reviewService.respondToChangeOrderViaToken` |

### Notifications, Analytics & Legacy Routes
- **Notifications (`/api/v1/notifications`):** `GET /`, `PATCH /read-all`, `PATCH /:id/read`.
- **Analytics (`/api/v1/analytics`):** `GET /overview`, `/status-distribution`, `/services`, `/velocity`, `/risks`.
- **Legacy (`sceneRoutes`, `catalogRoutes`, `stagingRoutes`, `renderRoutes`):** `/api/v1/projects/:projectId/scene`, `/api/v1/scenes/:sceneId*`, `/api/v1/catalog/*`, `/api/v1/staging/*`, `/api/v1/render(s)/*`.

---

## 2. End-to-End Request Traces

```mermaid
sequenceDiagram
    participant Client as Client (/review/[token])
    participant API as Express Router + reviewLimiter
    participant Ctrl as reviewController
    participant Svc as reviewService
    participant DB as MongoDB
    Client->>API: POST /api/v1/review/:token/deliverables/:id/revisions (pin + description)
    API->>Ctrl: submitRevision(req, res, next)
    Ctrl->>Svc: submitRevisionViaToken(token, deliverableId, body)
    Svc->>DB: Project.findOne({ reviewToken, reviewLinkEnabled: true })
    Svc->>DB: Deliverable.findOne({ _id, projectId, reviewStatus != PENDING_INTERNAL_REVIEW })
    Svc->>DB: RevisionRequest.countDocuments + RevisionRequest.save()
    Svc->>DB: Update Deliverable & Project status -> REVISION_REQUESTED
    Svc->>DB: Notification + ActivityLog.create()
    Svc-->>Ctrl: populated revision
    Ctrl-->>Client: 201 { success: true, data: { revision } }
```

### 1. User Registration
1. **Frontend:** `frontend/src/app/register/page.js` calls `registerFirm(...)` in `AuthContext.js` → `authService.registerFirm` (`frontend/src/services/authService.js`) → `api.post('/auth/register-firm', firmData)`.
2. **Middleware:** `authLimiter` (`backend/src/middleware/rateLimiter.js`) → `registerFirmValidator` (`backend/src/validators/authValidator.js`) → `validate` (`backend/src/middleware/validate.js`).
3. **Controller & Service:** `authController.registerFirm` (`backend/src/controllers/authController.js`) passes `accountRole` and firm fields to `authService.registerFirm` (`backend/src/services/authService.js`).
4. **Database:** Checks duplicate email (`User.findOne`), hashes password (`User.hashPassword`), creates `Workspace`, creates `User` (`PROJECT_MANAGER` or `FIRM_OWNER`), links `workspace.ownerId`, creates `Organization`, links `user.organizationId`, signs JWT (`signToken`).
5. **Response & UI:** Returns `201 { user, organization, workspace, token }`. `authService` stores token in `localStorage` (`archvizon_token`), `AuthContext` updates `user`, and `RegisterPage` routes to `/dashboard`.

### 2. Project & Agreement Creation
1. **Frontend:** `frontend/src/app/projects/new/page.js` builds `{ name, description, propertyType, location, deadline, agreement, services }` and calls `projectService.createProject(payload)` → `api.post('/projects', payload)`.
2. **Middleware:** `authenticate` (`auth.js`) → `authorizeFirmLeadership` (`rbac.js`) → `validateCreateProject` (`projectValidator.js`) → `validate`.
3. **Controller & Service:** `projectController.createProject` → `projectService.createProject` (`backend/src/services/projectService.js`).
4. **Database:** Normalizes `agreement` (`_normalizeAgreement`), saves `Project` (`DRAFT`, auto-generates `AV-*` `projectCode`, sets `ownerId`, `organizationId`, `workspaceId`), saves each `ServiceRequest`, writes `ActivityLog` (`PROJECT_CREATED`).
5. **Response & UI:** Returns `201 { project, services }`; frontend navigates to `/projects/${data.project._id}`.

### 3. Render Upload (`v1` or `v2+`)
1. **Frontend:** `DeliverableUploadModal.js` builds `FormData` (`file`, `notes`, `reviewStatus`, optional `title`, `deliverableType`, `serviceRequestId`, `hostedTourUrl`, `metadata`) and calls `deliverableService.uploadDeliverable` (`POST /projects/:projectId/deliverables`) or `uploadNewVersion` (`POST /deliverables/:id/versions`).
2. **Middleware:** `authenticate` → `upload.single('file')` (`backend/src/middleware/upload.js`, validates allowed extension and `maxUploadSizeMb`, saves temp file under `uploads/projects/<projectId>/`).
3. **Controller & Service:** `deliverableController.uploadDeliverable` / `uploadNewVersion` → `deliverableService`. Checks `assertWorkspaceAccess`, verifies role is `ADMIN` or assigned `VISUALIZATION_ARTIST` (`Assignment.exists`), calls `storageService.saveUploadedFile` (no-op locally; S3 `PutObjectCommand` + temp unlink if S3 enabled).
4. **Database:** Saves `Asset` and `Deliverable` (`version: 1` or `highestVersion + 1` with `parentDeliverableId`), sends notifications (`createNotification` or `notifyStaff`), updates `Project.status` to `OWNER_REVIEW` if `READY_FOR_OWNER`, creates `ActivityLog`.
5. **Response & UI:** Returns `201 { deliverable }`; `DeliverablePanel` triggers `fetchProjectDetails()` to refresh cards and version counters.

### 4. Client Sharing (Generate & Email Review Link)
1. **Frontend:** `ReviewLinkCard.js` calls `projectService.generateReviewLink(project._id)` (`POST /projects/:id/review-link`) and optionally `sendReviewLinkEmail(project._id, { recipientEmail })` (`POST /projects/:id/review-link/send`).
2. **Middleware & Controller:** `authenticate` → `projectController.generateReviewLink` / `sendReviewLinkEmail` → `projectService`.
3. **Service & DB:** Verifies workspace & owner/PM/Admin access, generates `crypto.randomBytes(24).toString('hex')` into `Project.reviewToken`, sets `reviewLinkEnabled: true`, builds `${CLIENT_URL}/review/${reviewToken}`, calls `emailService.sendReviewLinkEmail`, and logs `REVIEW_LINK_GENERATED` / `REVIEW_LINK_ROTATED` / `REVIEW_LINK_EMAILED` in `ActivityLog`.

### 5. Revision Submission (Authenticated or Token Portal)
1. **Frontend:** User clicks image in `PinnedRenderViewer.js` (computing `%` `(x, y)` from `getBoundingClientRect()`), enters `locationLabel` and `description`, and submits via:
   - Authenticated: `revisionService.requestRevision(deliverableId, { description, pin })` → `POST /api/v1/deliverables/:deliverableId/revisions`.
   - Public Portal: `reviewPortalService.submitRevision(token, deliverableId, { description, pin, clientName })` → `POST /api/v1/review/:token/deliverables/:deliverableId/revisions`.
2. **Backend:** `revisionService.requestRevision` or `reviewService.submitRevisionViaToken` validates coordinates (`0..100`), computes `pinNumber`, verifies project/deliverable visibility, saves `RevisionRequest`, updates `Deliverable.reviewStatus = 'REVISION_REQUESTED'`, advances `OWNER_REVIEW` → `REVISION_REQUESTED`, notifies assigned artists & staff, and logs `REVISION_REQUESTED`.
3. **Frontend Update:** `fetchPortalData()` or `fetchProjectDetails()` reloads `revisions`, `deliverables`, and `commercialSummary`, rendering the new numbered pin on the image.

### 6. Revision Classification
1. **Frontend:** PM/Admin opens `RevisionAssessmentModal.js`, picks `INCLUDED`, `ADDITIONAL_WORK` (+fee & days), or `STUDIO_CORRECTION`, adds `assessmentReason`, and calls `revisionService.assessRevision(revision._id, payload)` → `PATCH /api/v1/revisions/:revisionId/assess`.
2. **Backend:** `revisionController.assessRevision` → `revisionService.assessRevision`. Enforces `[PROJECT_MANAGER, ADMIN]`, `assertWorkspaceAccess`, sets `additionalCost` (`0` unless `ADDITIONAL_WORK`), saves `RevisionRequest`, notifies `project.ownerId`, and logs `REVISION_ASSESSED`.
3. **Frontend Update:** Re-fetches project, updating `commercialSummary` round counters and pin colors (`sky` / `amber` / `purple`).

### 7. Change-Order Creation & Client Response
1. **Creation:** PM/Admin clicks **Create Change Order** in `ChangeOrderPanel.js` → `POST /api/v1/projects/:projectId/change-orders` → `changeOrderController.createChangeOrder` → `changeOrderService.createChangeOrder`. Validates `[PROJECT_MANAGER, ADMIN]`, calculates `originalProjectPrice` + `additionalAmount` = `revisedProjectPrice`, saves `ChangeOrder` (`AWAITING_APPROVAL`), sets `RevisionRequest.changeOrderId`, notifies & emails owner, logs `CHANGE_ORDER_CREATED`.
2. **Approval/Rejection:** Client clicks **Approve Additional Work** or **Decline** → `POST /api/v1/change-orders/:changeOrderId/respond` (or `/api/v1/review/:token/change-orders/:changeOrderId/respond`) → `changeOrderService.respondToChangeOrder` / `reviewService.respondToChangeOrderViaToken`. Updates `ChangeOrder.status`, notifies staff and (if `APPROVED`) assigned artists (unlocking `ADDITIONAL_WORK` revisions for artists), emails creator, logs `CHANGE_ORDER_APPROVED` / `CHANGE_ORDER_REJECTED`.

### 8. Deliverable Approval & Project Completion
1. **Deliverable Approval:** Client clicks **Approve** (`POST /api/v1/deliverables/:deliverableId/approve` or `/api/v1/review/:token/deliverables/:deliverableId/approve`) → `revisionService.approveDeliverable` / `reviewService.approveDeliverableViaToken`. Marks `Deliverable.reviewStatus = 'APPROVED'`, records `approvedBy`/`approvedByName` and `approvedAt`, transitions `Project.status` `OWNER_REVIEW` → `APPROVED` if all non-internal deliverables are `APPROVED`, notifies artists & staff, logs `DELIVERABLE_APPROVED`.
2. **Project Completion:** PM, Admin, or owning Firm Owner clicks **Mark Completed** in `StatusTransitionControl.js` → `POST /api/v1/projects/:projectId/complete` → `authorizeFirmLeadership` → `revisionController.completeProject` → `revisionService.completeProject`. Verifies `>= 1` deliverable, `0` unapproved deliverables, and valid `APPROVED` → `COMPLETED` transition; saves project, notifies owner, logs `PROJECT_COMPLETED`.

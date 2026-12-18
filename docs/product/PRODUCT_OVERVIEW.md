# Archvizon — Product Overview

## 1. What Archvizon Is

**Archvizon** is a multi-tenant B2B SaaS platform built for **architectural visualization studios** and their clients (**real estate developers, architectural practices, interior design studios, and property marketing agencies**).

It is a **project agreement, render review, revision-scope, change-order, and deliverable-management system**—not a 3D rendering engine or CAD authoring tool. Studios produce renders and visual assets in external tools (such as Blender, 3ds Max, D5 Render, or Unreal Engine) and use Archvizon to run the commercial and production workflow around those deliverables.

At its core, Archvizon structures every visualization project around four operational questions:

1. **What did the studio promise?** *(Original project agreement: budget, currency, agreed deliverables summary, included revision rounds, extra camera-angle rate, major change policy, and scope rules)*
2. **What changes is the client asking for?** *(Versioned render uploads paired with click-to-pin `(x, y)` annotations and descriptions)*
3. **Which requests are covered, and which require extra payment?** *(Studio classification into `INCLUDED`, `ADDITIONAL_WORK`, or `STUDIO_CORRECTION`, followed by priced `ChangeOrder` proposals)*
4. **Has the client formally approved the final output?** *(Version comparison `v1` vs. `v2+`, timestamped approvals, decision history, and controlled high-resolution downloads)*

---

## 2. The Industry Problem & Why Archvizon Exists

Architectural visualization studios operate on fixed-scope or milestone agreements, yet client feedback rarely arrives in a structured format. In a typical engagement:

- A studio agrees to deliver **5 photorealistic exterior renders** for **₹50,000** with **3 included revision rounds**, an agreed extra camera-angle price of **₹3,000**, and a target deadline.
- Feedback arrives across WhatsApp, email attachments, and phone calls without coordinates, version links, or scope tracking.
- Clients mix minor tweaks (warmer lighting), studio mistakes (a UV texture glitch), and major out-of-scope additions (a brand-new poolside night camera view or structural facade redesign) into the same message.

Without a single system tying **agreement terms → render versions → pinned feedback → scope classification → priced change orders → approvals**, studios suffer from:

- **Scope creep & unpaid work:** Extra camera angles and structural redesigns are executed for free to preserve client relationships.
- **Unlimited revision loops:** Neither party can verify how many included rounds have already been consumed.
- **Ambiguous feedback:** Vague comments like *"fix the balcony area"* cause rework and wasted render time.
- **Disputed agreements & missing audit trails:** Approvals, change-order sign-offs, and deliverable versions are buried in chat logs.
- **Internal exposure:** Unfinished artist drafts or internal studio notes accidentally leak to clients.

---

## 3. Target Market & Users

| Segment | Examples in Codebase (`Organization.organizationType`, `seed.js`) | Primary Use Case |
|---|---|---|
| **Visualization Studios** | 3D CGI Studios (`OTHER`, `PROJECT_MANAGER` / `ADMIN` workspaces like *XYZ Visualizations*, *Lumen 3D Studio*) | Lock project agreements, manage artists, share client review links, classify pins, issue Change Orders, and deliver approved renders. |
| **Real Estate Developers** | Property developers (`DEVELOPER`, e.g., *ABC Developers*, *Lumen Realty Pune*) | Submit/review project briefs, inspect renders via portal or login, request pinned changes, approve Change Orders, and download final marketing visuals. |
| **Architectural & Interior Firms** | `ARCHITECTURAL_FIRM`, `INTERIOR_STUDIO`, `MARKETING_AGENCY` | Collaborate with visualization teams on CGI renders, virtual staging pairs, and walkthrough deliverables. |

---

## 4. Value Proposition & How Archvizon Solves the Problem

| Pain Point | How Archvizon Solves It in Code | Implementation Anchor |
|---|---|---|
| **Disputed Scope & Budget** | Stores structured `agreement` terms directly on `Project` (`budget`, `currency`, `agreedDeliverablesSummary`, `includedRevisionRounds`, `extraCameraAnglePrice`, `majorChangePolicy`, `scopeRules`). | `backend/src/models/Project.js`, `frontend/src/components/projects/ProjectAgreementCard.js` |
| **Client Friction** | Generates a revocable, rotatable private link (`/review/[token]`) where clients inspect renders, drop pins, approve Change Orders, and sign off without creating a login account. | `backend/src/services/reviewService.js`, `frontend/src/app/review/[token]/page.js` |
| **Ambiguous Feedback** | Interactive click-to-pin viewer records percentage `(x, y)` coordinates, `locationLabel`, and sequential `pinNumber` tied to a specific `Deliverable` version. | `backend/src/models/RevisionRequest.js`, `frontend/src/components/revisions/PinnedRenderViewer.js` |
| **Unpaid Extra Work** | Studio PMs/Admins classify each revision as `INCLUDED`, `ADDITIONAL_WORK` (+cost & deadline impact), or `STUDIO_CORRECTION`, and bundle out-of-scope work into a `ChangeOrder` showing `Original + Extra = Revised Total`. | `backend/src/services/revisionService.js`, `backend/src/services/changeOrderService.js` |
| **Artists Doing Unapproved Extra Work** | Backend filters `ADDITIONAL_WORK` revisions from `VISUALIZATION_ARTIST` views and blocks `respondToRevision` unless the linked `ChangeOrder` is `APPROVED`. | `backend/src/services/projectService.js`, `backend/src/services/revisionService.js` |
| **Lost Version & Decision History** | Every new upload creates an immutable versioned `Deliverable` (`v1`, `v2`, ...) linked via `parentDeliverableId`, viewable side-by-side or via split slider, with actions recorded in `ActivityLog`. | `backend/src/services/deliverableService.js`, `frontend/src/components/deliverables/RenderVersionCompareModal.js` |
| **Multi-Studio Isolation** | Every `Workspace` isolates its users, organizations, projects, deliverables, assets, revisions, comments, change orders, and activity logs via `workspaceId` checks. | `backend/src/models/Workspace.js`, `backend/src/utils/workspaceAccess.js` |

---

## 5. Main Capabilities (Current Product Scope)

Per `TRACK.md` and the active UI (`frontend/src/app/projects/[id]/page.js` and `frontend/src/app/review/[token]/page.js`), Archvizon's active MVP capabilities are:

1. **Multi-Tenant Studio Workspaces & RBAC:** Isolated `Workspace` and `Organization` accounts with role-scoped dashboards for `FIRM_OWNER`, `PROJECT_MANAGER`, `VISUALIZATION_ARTIST`, and `ADMIN`.
2. **Project Briefs & Original Agreements:** Project creation with service selection (`CGI_RENDERING`, `VIRTUAL_STAGING`, `VIRTUAL_WALKTHROUGH`), source CAD/reference file uploads, and commercial agreement baselines.
3. **Private Client Review Portal (`/review/[token]`):** Studio-branded, zero-login client portal with live commercial summary cards, version switcher, pin annotations, Change Order decisions, and final approval.
4. **Versioned Deliverables & Internal Review Gate:** Artists upload `v1`, `v2`, ... as `PENDING_INTERNAL_REVIEW` (hidden from clients) or `READY_FOR_OWNER`, with PM release controls and `v1` vs. `v2` split-slider/side-by-side comparison.
5. **Pin-on-Image Revisions & Scope Classification:** Click-to-pin feedback on renders, automated round tracking (`computeCommercialSummary`), and three-way studio classification (`INCLUDED`, `ADDITIONAL_WORK`, `STUDIO_CORRECTION`).
6. **Change Orders (Additional Work Proposals):** Formal commercial proposals calculating revised totals and requiring client `APPROVED` / `REJECTED` sign-off.
7. **Notifications, Comments & Audit Logs:** In-app notification bell, internal vs. client-visible comments, transactional SMTP emails (when configured), and immutable `ActivityLog` timelines.
8. **Production Analytics & Admin Oversight:** Pipeline KPIs, status distribution, deadline risk alerts, artist velocity metrics, and user directory management.

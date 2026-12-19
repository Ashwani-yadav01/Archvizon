# PRODUCT REQUIREMENTS DOCUMENT

# Archvizon

**Architectural Visualization Client, Scope-Control & Production-Management Platform**  
*Architectural CGI Rendering, Manual Virtual Staging, Virtual Walkthroughs, Pinned Feedback & Change Orders*

| Attribute | Value |
|---|---|
| **Document Title** | Product Requirements Document (PRD) |
| **Project Name** | Archvizon |
| **Product Category** | Multi-Tenant B2B SaaS — Architectural Visualization Operations & Client Review Platform |
| **Frontend Platform** | Next.js 14 (App Router), React 18, JavaScript, Tailwind CSS |
| **Backend Platform** | Node.js, Express.js REST API (`/api/v1`) |
| **Database** | MongoDB with Mongoose 8 ODM |
| **Target Market** | Global & India (Real Estate Developers, Architectural Practices, Interior Studios & Visualization Studios) |
| **Document Status** | Draft / Under Review |
| **Date** | 19 December 2026 |

---

## Contents

1. [Introduction and Product Definition](#1-introduction-and-product-definition)
   - 1.1 [Document Information](#11-document-information)
   - 1.2 [Executive Summary](#12-executive-summary)
   - 1.3 [Problem Statement](#13-problem-statement)
   - 1.4 [Product Scope](#14-product-scope)
   - 1.5 [Target Audience](#15-target-audience)
2. [Market Research and User Requirements](#2-market-research-and-user-requirements)
   - 2.1 [Global Competitor Analysis](#21-global-competitor-analysis)
   - 2.2 [Regional & Workflow Alternatives (India & Global)](#22-regional--workflow-alternatives-india--global)
   - 2.3 [Competitor Observations and Product Actions](#23-competitor-observations-and-product-actions)
3. [Platform Structure and User Experience](#3-platform-structure-and-user-experience)
   - 3.1 [For Firm Owner / Client](#31-for-firm-owner--client)
   - 3.2 [For Visualization Artist](#32-for-visualization-artist)
   - 3.3 [For Project Manager / Studio Lead](#33-for-project-manager--studio-lead)
   - 3.4 [For Administrator](#34-for-administrator)
   - 3.5 [For External Client Reviewer (`/review/[token]`)](#35-for-external-client-reviewer-reviewtoken)
   - 3.6 [Responsive Design Specification](#36-responsive-design-specification)
   - 3.7 [Color Palette & Design Tokens](#37-color-palette--design-tokens)
4. [Client / Firm & Review Portal Functional Requirements](#4-client--firm--review-portal-functional-requirements)
   - 4.1 [Homepage / Landing Specification](#41-homepage--landing-specification)
   - 4.2 [Registration, Authentication & Workspace Isolation](#42-registration-authentication--workspace-isolation)
   - 4.3 [Firm Owner Dashboard Specification](#43-firm-owner-dashboard-specification)
   - 4.4 [Project Intake & Service Request Creation](#44-project-intake--service-request-creation)
   - 4.5 [Original Project Agreement & Scope Rules](#45-original-project-agreement--scope-rules)
   - 4.6 [File & Source Asset Management](#46-file--source-asset-management)
   - 4.7 [Deliverable Review, Pin-on-Image Feedback & Comparisons](#47-deliverable-review-pin-on-image-feedback--comparisons)
   - 4.8 [Change Orders & Additional Work Proposals](#48-change-orders--additional-work-proposals)
   - 4.9 [Deliverable Approval & Final Download Lifecycle](#49-deliverable-approval--final-download-lifecycle)
   - 4.10 [Notifications, Comments & Email Communication](#410-notifications-comments--email-communication)
5. [Studio Operations, Artist & Admin Requirements](#5-studio-operations-artist--admin-requirements)
   - 5.1 [Project Manager & Admin Dashboards](#51-project-manager--admin-dashboards)
   - 5.2 [Project Status Lifecycle & Transition Rules](#52-project-status-lifecycle--transition-rules)
   - 5.3 [Team Assignment & Production Management](#53-team-assignment--production-management)
   - 5.4 [Deliverable & Version Management](#54-deliverable--version-management)
   - 5.5 [Organization, Workspace & Member Management](#55-organization-workspace--member-management)
   - 5.6 [Production Analytics & Commercial Reporting](#56-production-analytics--commercial-reporting)
   - 5.7 [Content, Service Catalog & Platform Settings](#57-content-service-catalog--platform-settings)
   - 5.8 [Roles and Permissions Matrix (RBAC)](#58-roles-and-permissions-matrix-rbac)
6. [Technical Architecture and System Design](#6-technical-architecture-and-system-design)
   - 6.1 [Technology Stack](#61-technology-stack)
   - 6.2 [System Architecture Diagram](#62-system-architecture-diagram)
   - 6.3 [Frontend & Backend Application Structure](#63-frontend--backend-application-structure)
   - 6.4 [API Integration & Endpoint Specification](#64-api-integration--endpoint-specification)
   - 6.5 [Data Ownership and Database Design](#65-data-ownership-and-database-design)
   - 6.6 [File Storage & Media Processing Integration](#66-file-storage--media-processing-integration)
   - 6.7 [Authentication, Token & Review-Link Security Flow](#67-authentication-token--review-link-security-flow)
   - 6.8 [Notification & Transactional Email Integration](#68-notification--transactional-email-integration)
7. [Non-Functional Requirements](#7-non-functional-requirements)
   - 7.1 [Performance Requirements](#71-performance-requirements)
   - 7.2 [Security Requirements](#72-security-requirements)
   - 7.3 [Accessibility Requirements](#73-accessibility-requirements)
   - 7.4 [SEO Requirements](#74-seo-requirements)
   - 7.5 [Legal, Privacy & Intellectual Property Requirements](#75-legal-privacy--intellectual-property-requirements)
8. [QA, Testing and Deployment](#8-qa-testing-and-deployment)
   - 8.1 [Testing Strategy](#81-testing-strategy)
   - 8.2 [Test Case Specifications](#82-test-case-specifications)
   - 8.3 [User Acceptance Testing (UAT) Checklist](#83-user-acceptance-testing-uat-checklist)
   - 8.4 [Deployment Architecture](#84-deployment-architecture)
9. [Project Planning and Appendix](#9-project-planning-and-appendix)
   - 9.1 [Project Roadmap](#91-project-roadmap)
   - 9.2 [Risk Management](#92-risk-management)
   - 9.3 [Open Questions](#93-open-questions)
   - 9.4 [Glossary](#94-glossary)
   - 9.5 [References](#95-references)

---

## 1. Introduction and Product Definition

### 1.1 Document Information

| Field | Detail |
|---|---|
| **Document Title** | Product Requirements Document |
| **Project Name** | Archvizon |
| **Product Category** | Architectural Visualization Client, Review & Production-Management Platform |
| **Frontend** | Next.js 14 (App Router), React 18, JavaScript, Tailwind CSS |
| **Backend** | Node.js, Express.js REST API (`/api/v1`) |
| **Database** | MongoDB with Mongoose ODM |
| **Storage** | Local Persistent Disk or S3-Compatible Object Storage (AWS S3 / Cloudflare R2) |
| **Target Market** | India & Global B2B Real Estate, Architecture & 3D Visualization Studios |
| **Document Status** | Draft / Under Review |
| **Date** | 19 December 2026 |

### 1.2 Executive Summary

Archvizon is a multi-tenant B2B web platform designed for **architectural visualization studios** and their commissioning clients—**real estate developers, architectural practices, interior design studios, and property marketing agencies**.

It provides one structured workspace through which teams manage **original project agreements, source file submissions, service requests, team assignments, versioned deliverable reviews, click-to-pin visual feedback, revision-scope classification, priced change orders, formal approvals, and controlled high-resolution downloads**.

Archvizon supports three visualization service categories:
1. **Architectural CGI Rendering** — Photorealistic interior, exterior, aerial, day/night still images produced from architectural plans, references, or supported 3D files.
2. **Manual Virtual Staging** — Human-led furnishing and styling of interior photographs or scenes, preserving the original image for before-and-after comparison.
3. **Virtual Walkthroughs** — Walkthrough videos, 360° panoramic tours, or supported hosted/browser-viewable experiences.

> **Product Boundary:** Archvizon is **not** a custom photorealistic rendering engine or CAD/BIM authoring application. Visualization artists produce visual outputs using external software (Blender, 3ds Max, D5 Render, Unreal Engine, Corona/V-Ray, etc.) and upload previews and final deliverables into Archvizon.

At its core, Archvizon structures every visualization engagement around four operational questions:
1. **What did the studio promise?** *(Agreement baseline: budget, currency, agreed deliverables, included revision rounds, extra camera-angle price, major change policy, scope rules)*
2. **What changes is the client asking for?** *(Versioned render uploads paired with click-to-pin `(x, y)` annotations and descriptions)*
3. **Which requests are covered, and which require extra payment?** *(Studio classification into `INCLUDED`, `ADDITIONAL_WORK`, or `STUDIO_CORRECTION`, bundled into priced `ChangeOrder` proposals)*
4. **Has the client formally approved the final output?** *(Version comparison `v1` vs. `v2+`, timestamped approvals, immutable audit history, and authorized clean high-res downloads)*

### 1.3 Problem Statement

Architectural visualization studios work on fixed-scope or milestone agreements, yet client collaboration is routinely fragmented across WhatsApp, email attachments, Google Drive links, and phone calls:

- **Scope creep & unpaid extra work:** Clients mix minor tweaks (warmer lighting), studio mistakes (UV/texture glitches), and major out-of-scope additions (new camera angles, structural facade redesigns) in a single chat message. Studios frequently absorb unpaid work to maintain relationships.
- **Unlimited revision loops:** Without structured round tracking linked to the original agreement, neither party can verify how many included revision rounds have been consumed.
- **Ambiguous visual feedback:** Text-only comments such as *"fix the balcony area"* or *"adjust the chair"* lack coordinates and version context, causing wasted render cycles.
- **Missing version & approval trails:** Deliverable versions (`v1`, `v2`, `final_final_2.jpg`), change-order approvals, and sign-offs are buried in chat logs, leading to disputes at billing or handover.
- **Accidental leakage of internal drafts:** Unfinished artist drafts, unapproved renders, and internal production notes risk being shared with clients.
- **Client onboarding friction:** External stakeholders (developers, investors, architects) often refuse to register for yet another project-management tool just to review a few images.

### 1.4 Product Scope

#### 1.4.1 In Scope — MVP

- Responsive marketing landing page explaining the 4-step workflow.
- Multi-tenant studio/firm registration, JWT login, profile management, and password reset (`forgot-password` / `reset-password`).
- Role-based dashboards for `FIRM_OWNER`, `PROJECT_MANAGER`, `VISUALIZATION_ARTIST`, and `ADMIN`.
- Project intake wizard with embedded **Original Agreement** terms (budget, currency, deliverables summary, included rounds, extra camera-angle price, major change policy, scope rules).
- Service request capture for CGI Rendering, Manual Virtual Staging, and Virtual Walkthroughs.
- Source asset uploads (CAD/PDF/3D/reference images) with MIME/extension/size validation and private storage.
- 12-state backend-validated project lifecycle (`DRAFT` → `COMPLETED` / `CANCELLED`) including PM clarification loops (`AWAITING_INFORMATION`).
- Team assignment and artist workload scoping.
- Versioned deliverable uploads (`v1`, `v2+` via `parentDeliverableId`), internal QA gate (`PENDING_INTERNAL_REVIEW` → `READY_FOR_OWNER`), WebP thumbnail generation, and watermarked preview streaming.
- **Private Client Review Portal (`/review/[token]`)** — studio-branded, zero-login, revocable, rotatable review link with commercial summary cards, version comparison, pin annotations, Change Order decisions, and final approval.
- Click-to-pin `(x, y)` visual annotations with sequential `pinNumber` and `locationLabel`.
- Three-way revision scope classification (`INCLUDED`, `ADDITIONAL_WORK`, `STUDIO_CORRECTION`) with automated round counting and artist visibility gating for unapproved extra work.
- Formal `ChangeOrder` proposals (`Original + Extra = Revised Total`), client approve/reject workflow, and automatic `Project.deadline` extension upon approval.
- Deliverable agreement locking with before/after diff snapshots in `ActivityLog`.
- Track-level latest-version approval & controlled clean high-resolution final downloads.
- Before/after slider comparison (virtual staging & `v1` vs. `v2` renders), walkthrough video player, and 360° panorama viewer.
- In-app notifications, internal vs. client-visible comments, optional SMTP transactional emails, and immutable activity logs.
- Production analytics (pipeline KPIs, status distribution, service demand, artist velocity, deadline risk alerts) and admin oversight.

#### 1.4.2 Future Scope

- Full payment gateway & invoicing integration (Razorpay / Stripe) with PDF invoices and payment milestones tied to `ChangeOrder` and `Project`.
- Real-time collaborative updates via Socket.IO (instant pin drop, comment, and notification push without polling).
- Direct browser-to-S3/R2 presigned multipart uploads for multi-gigabyte 3D/BIM archives and 4K/8K walkthrough videos.
- Automated background email queue with retry policies and dead-letter handling.
- Advanced 3D/glTF interactive browser viewer with camera bookmarks (conditional on format validation).
- Frame-accurate timeline drawing annotations for walkthrough videos.
- Subscription & billing-tier enforcement (`Workspace.plan` limits for storage, active projects, and seats).
- Self-serve multi-user client organization portals with granular client-side permissions.
- Dedicated mobile companion app (iOS / Android) for on-site developers and architects.
- CRM / ERP / accounting integrations (Zoho, Tally, QuickBooks) and Slack/WhatsApp Business notifications.

### 1.5 Target Audience

#### 1.5.1 Primary Audience

- **Architectural Visualization Studios (India & Global):** 3D CGI studios, boutique rendering teams, and production leads (aged 24–45) delivering interior/exterior stills, staging, and walkthroughs on fixed-scope contracts.
- **Real Estate Developers:** Residential, commercial, and mixed-use property developers commissioning marketing renders, brochure visuals, and walkthroughs.
- **Architectural & Interior Design Firms:** Principal architects, design directors, and studio owners managing multiple visualization packages simultaneously.

#### 1.5.2 Secondary Audience

- Property marketing & branding agencies coordinating campaigns for real estate launches.
- Freelance 3D visualization artists collaborating as assigned contractors on studio projects.
- External project stakeholders (investors, structural consultants, sales heads) who need zero-login render review links.

---

## 2. Market Research and User Requirements

### 2.1 Global Competitor Analysis

#### 2.1.1 Frame.io (Adobe)
- **Website:** https://frame.io/
- **Positioning:** Cloud-based creative review and approval platform focused primarily on video post-production and Adobe Creative Cloud workflows.
- **Core Capabilities:**
  - Frame-accurate video timeline comments and on-frame drawing annotations.
  - High-resolution image review with side-by-side version comparison.
  - Direct Adobe Premiere Pro / After Effects timeline integration.
  - Shareable review links for external guests without paid seats.
  - Enterprise security features including forensic watermarking and DRM.
- **Observed Pricing:**
  - Bundled/Free tier with limited storage; Pro plan around **\$15/user/month** (small team cap); Team plan around **\$25/user/month**; custom Enterprise pricing.

#### 2.1.2 MarkUp.io
- **Website:** https://www.markup.io/
- **Positioning:** Multi-format visual pinning and client feedback platform built around unlimited stakeholder access.
- **Core Capabilities:**
  - Click-to-pin coordinate comments on images, PDFs, live websites, and videos.
  - Unlimited users/guests on all paid plans.
  - Custom branding and vanity domains on higher tiers.
  - Strong multi-page PDF proofing for presentation decks and drawing sets.
- **Observed Pricing:**
  - Pro plan starts around **\$79/month** (capped active MarkUps, 100–200 GB storage, unlimited users); Business plan around **\$499/month**; custom Enterprise.

#### 2.1.3 Krock.io
- **Website:** https://krock.io/
- **Positioning:** Hybrid creative project management and media proofing tool for lean video/creative studios.
- **Core Capabilities:**
  - Combines production tasks/milestones/storyboards with frame-accurate video, audio, image, and PDF review.
  - Unlimited external reviewers on all plans.
  - Integrations with Adobe CC, DaVinci Resolve, Final Cut Pro, and Slack.
- **Observed Pricing:**
  - Free plan (\$0, 1 user, 2 GB, 2 projects); Pro plan around **\$10/user/month** (2 TB storage, unlimited workspaces/projects).

#### 2.1.4 Filestage & Ziflow
- **Websites:** https://filestage.io/ | https://www.ziflow.com/
- **Positioning:** Structured online proofing and approval governance platforms for marketing teams, agencies, and compliance-heavy enterprises.
- **Core Capabilities:**
  - Multi-stage approval workflows, version comparison, and automated compliance checklists (AI review agents).
  - Support for 1,200+ file formats (Ziflow) and unlimited reviewers across plans.
  - Detailed audit trails for regulated industries.
- **Observed Pricing:**
  - Filestage: Free tier; flat team plans starting around **\$119/month** (Basic) to **\$349/month** (Professional).
  - Ziflow: Free personal tier; paid plans starting around **\$199–\$249/month** scaling to **\$329+/month** and Enterprise.

### 2.2 Regional & Workflow Alternatives (India & Global)

In the Indian architectural visualization market (and among small/mid-size studios globally), the primary real-world "competitors" are **fragmented general-purpose tools**:

| Alternative | How Studios Use It | Core Gap for ArchViz |
|---|---|---|
| **WhatsApp + Phone Calls** | Sending low-res JPG previews and receiving voice/text feedback. | Compresses images, loses coordinates/versions, mixes personal and project chats, zero scope or billing audit trail. |
| **Google Drive / WeTransfer** | Sharing heavy source CAD files and final high-res renders. | No pin-on-image review, no revision round counter, no internal draft gate, expiring links. |
| **Email Threads + PDF Markups** | Formal agreements and consolidated revision sheets. | Slow version sprawl (`Final_v3_edited.pdf`), hard to link individual comments to scope or extra cost. |
| **Generic PM Tools (Notion / Trello / Asana)** | Tracking tasks and deadlines internally. | Built for text tasks, not high-res render pinning, before/after staging comparison, or priced ArchViz Change Orders. |

### 2.3 Competitor Observations and Product Actions

| Competitor Observation | Archvizon Product Action |
|---|---|
| Generic proofing tools (Frame.io, MarkUp.io, Filestage) stop at comments and approvals—they do **not** link feedback to **commercial scope or extra pricing**. | Embed an **Original Agreement** baseline on every project, classify every pin (`INCLUDED`, `ADDITIONAL_WORK`, `STUDIO_CORRECTION`), and bundle extra work into priced **Change Orders**. |
| Per-seat pricing penalizes studios with many rotating real estate clients. | Provide zero-login, token-gated **Private Review Links (`/review/[token]`)** so external clients review, pin, and approve without creating accounts. |
| High-res ArchViz renders sent without protection risk premature use before payment/approval. | Serve **watermarked previews** and optimized WebP thumbnails during review; reserve clean high-resolution files for authorized final downloads. |
| Artists waste time or accidentally work on unapproved client requests. | Filter `ADDITIONAL_WORK` revisions from `VISUALIZATION_ARTIST` views and block responses until the linked `ChangeOrder` is `APPROVED`. |
| Virtual staging and render iterations require visual proof of improvement. | Ship built-in **split-slider Before/After comparison** and **`v1` vs. `v2` version comparison** modals directly inside both workspace and client review portals. |
| Indian and global studios operate in varied currencies (`INR`, `USD`, etc.). | Store project currency on `agreement` and `ChangeOrder` records with clear `Original + Extra = Revised Total` breakdowns. |

---

## 3. Platform Structure and User Experience

### 3.1 For Firm Owner / Client

#### 3.1.1 Main Navigation
- Dashboard (`FirmDashboard`)
- Projects (List, Filters, New Project)
- Organization & Team (`Firm Workspace & Staff`)
- Notifications (Bell & Inbox)
- Profile & Account Settings
- Theme Toggle (Light / Dark)
- Logout

#### 3.1.2 Complete Sitemap
- **Public Entry**
  - Home (`/`)
  - Sign In (`/login`)
  - Create Workspace (`/register`)
  - Reset Password (`/reset-password`)
- **Firm Dashboard (`/dashboard`)**
  - Firm Projects Tab (KPIs, Active, Completed, Awaiting Action, Search & Status Filter)
  - Firm Workspace & Staff Tab (Organization details, invite/manage members)
- **Projects**
  - Create New Project & Agreement (`/projects/new`)
  - Project Workspace (`/projects/[id]`)
    - Agreement & Brief
    - Renders & Deliverables
    - Revisions (Pin-on-Image)
    - Change Orders
    - Feedback & Comments
    - Source Materials / Assets
    - Team
    - Activity Timeline
- **Client Review Portal**
  - Shareable Private Review Link (`/review/[token]`)

#### 3.1.3 Navigation Structure

| Element | Behaviour |
|---|---|
| **Logo (Archvizon)** | Navigates to `/dashboard` (authenticated) or `/` (public) |
| **New Project** | Opens project intake & original agreement form (`/projects/new`) |
| **Project Card** | Opens `/projects/[id]` tabbed workspace |
| **Notification Bell** | Opens unread/recent notification popover (30s polling) |
| **Theme Switcher** | Toggles Tailwind `dark` class persisted in `ThemeContext` |
| **Profile / Sign Out** | Opens account actions or clears JWT session & cookie |

```mermaid
flowchart TD
    Home["/ (Marketing Landing)"] --> Login["/login"]
    Home --> Register["/register (FIRM_OWNER)"]
    Login --> Dash["/dashboard (FirmDashboard)"]
    Register --> Dash
    Dash --> NewProj["/projects/new"]
    Dash --> Org["Workspace & Staff Tab"]
    Dash --> Proj["/projects/[id]"]
    Proj --> T1["Agreement & Brief"]
    Proj --> T2["Renders & Deliverables"]
    Proj --> T3["Revisions (Pinned)"]
    Proj --> T4["Change Orders"]
    Proj --> T5["Feedback & Comments"]
    Proj --> T6["Source Materials"]
    Proj --> T7["Team"]
    Proj --> T8["Activity Timeline"]
    Proj -.-> Review["/review/[token] (External Client)"]
```

### 3.2 For Visualization Artist

#### 3.2.1 Main Navigation
- Dashboard (`ArtistDashboard` — Assigned Projects & Task Summary)
- Assigned Projects (`/projects/[id]`)
- Notifications
- Account / Logout

#### 3.2.2 Complete Sitemap
- **Artist Dashboard (`/dashboard`)**
  - KPI Summary (Assigned Projects, Active In Progress, Pending Revisions, Submitted for QA)
  - Assigned Project Cards
- **Project Workspace (`/projects/[id]`)**
  - Brief & Scope Reference *(read-only; commercial Change Orders hidden)*
  - Source Materials *(download permitted CAD/PDF/reference assets)*
  - Renders & Deliverables *(upload `v1`, `v2+`, view internal drafts)*
  - Revisions *(only `INCLUDED`, `STUDIO_CORRECTION`, or `ADDITIONAL_WORK` with `APPROVED` ChangeOrder)*
  - Feedback & Comments *(internal studio notes + client-visible comments)*
  - Team *(view assigned collaborators)*
  - Activity Timeline

### 3.3 For Project Manager / Studio Lead

#### 3.3.1 Main Navigation
- Dashboard (`ManagerDashboard`)
- Production Pipeline
- Production Analytics
- Organization Workspaces
- Notifications & Account

#### 3.3.2 Complete Sitemap
- **Production Pipeline Tab**
  - KPI Overview (Total Projects, Active Production, Pending Review, Overdue / At Risk)
  - Filterable Project Table & Cards (Status, Service Type, Search)
  - Quick Status Transitions & Clarification Requests
- **Production Analytics Tab (`AnalyticsDashboard`)**
  - Overview Metrics & Status Distribution
  - Service Demand Breakdown
  - Artist Velocity & Workload
  - Deadline Risk Alerts
- **Organization Workspaces Tab**
  - Provision/Invite `VISUALIZATION_ARTIST` and `PROJECT_MANAGER` Accounts
  - Manage Roles & Workspace Members
- **Project Workspace (`/projects/[id]`)**
  - Full 8-tab access including internal QA release gate (`PENDING_INTERNAL_REVIEW` → `READY_FOR_OWNER`), Revision Scope Assessment (`INCLUDED` / `ADDITIONAL_WORK` / `STUDIO_CORRECTION`), Change Order Creation, Review Link Management (Generate/Rotate/Revoke/Email), Team Assignment, and Project Completion.

### 3.4 For Administrator

#### 3.4.1 Main Navigation
- Dashboard (`AdminDashboard`)
- User Directory & RBAC
- Platform Projects Oversight
- Platform Health & Diagnostics
- Account / Logout

#### 3.4.2 Complete Sitemap
- **User Directory & RBAC** — Search/filter users, change roles (`FIRM_OWNER`, `VISUALIZATION_ARTIST`, `PROJECT_MANAGER`, `ADMIN`), suspend/activate accounts.
- **Platform Projects Oversight** — Access and filter projects across authorized scope, manage locked agreements, delete any project when authorized.
- **Platform Health** — Real-time view of `GET /api/v1/health` (database connectivity, uptime, storage provider, SMTP email configuration).

```mermaid
flowchart LR
    Admin["Admin Dashboard"] --> Users["User Directory & RBAC"]
    Admin --> Projects["Platform Projects Oversight"]
    Admin --> Health["System Health & Config"]
    Users --> Roles["Role Elevation & Status Controls"]
    Projects --> Workspace["/projects/[id] Full Access"]
    Health --> Status["DB / Storage / SMTP Status"]
```

### 3.5 For External Client Reviewer (`/review/[token]`)

Zero-login, studio-branded client review portal accessed strictly via a private 48-character hex `reviewToken`:
- **Branded Header:** Studio logo, `brandName`, project name, `projectCode`, status badge.
- **Commercial Summary Strip:** Original Budget, Approved Change Orders, Revised Total, Included Revision Rounds Used vs. Remaining.
- **Agreement Panel:** View locked/active agreement terms and formally accept agreement.
- **Released Deliverables Gallery:** Preview watermarked/thumbnailed images, play walkthrough videos, inspect 360° panoramas, compare `v1` vs. `v2` renders, and compare staging Before/After pairs.
- **Interactive Pin-on-Image Viewer:** Drop numbered `(x, y)` pins directly on released renders with descriptions.
- **Change Orders Panel:** Review pending extra-work proposals and approve or reject with notes.
- **Approval & Final Download:** Approve latest track deliverable and download clean authorized final files.
- **Public Comments & Decision History:** View client-visible comments and sanitized `ActivityLog` timeline.

### 3.6 Responsive Design Specification

| Screen | Viewport Width | Layout Specification |
|---|---|---|
| **Small Mobile** | `320 px` | Single-column stacked cards, collapsible nav drawer, horizontally scrollable tabs (no page overflow) |
| **Mobile** | `375 – 430 px` | Single/two-column KPI tiles, stacked forms, touch-friendly pin zoom/tap |
| **Tablet** | `768 px` | Two-column project & deliverable grids, side-by-side modal previews where space permits |
| **Laptop** | `1366 px` | Three-column card grids, full top navbar, split viewer + comment sidebar |
| **Desktop** | `1920 px` | Max-width `7xl` (`1280px`) centered containers, wide render inspection modal & compare slider |

### 3.7 Color Palette & Design Tokens

Defined in `frontend/tailwind.config.js` (supports Light and Dark modes via Tailwind `darkMode: 'class'`):

| Token | Intended Use | Color Value |
|---|---|---|
| **Primary Brand Accent (`accent.DEFAULT`)** | Primary CTAs, active tabs, brand highlights | `#0284c7` (Architectural Sky Blue) |
| **Primary Hover (`accent.hover`)** | Hover/active state for primary actions | `#0369a1` |
| **Highlight / Warning (`accent.gold`)** | Pending reviews, change orders, scope alerts | `#d97706` (Amber/Gold) |
| **Surface Light (`brand.50` / `brand.100`)** | Light mode backgrounds & cards | `#f8fafc` / `#f1f5f9` |
| **Surface Dark (`brand.900` / `brand.950`)** | Dark mode surfaces & canvas | `#0f172a` / `#020617` |
| **Border Neutral (`brand.200` / `brand.800`)** | Dividers, card borders, input outlines | `#e2e8f0` / `#1e293b` |
| **Body Text (`brand.900` / `brand.100`)** | Primary readable text | `#0f172a` (light) / `#f1f5f9` (dark) |
| **Error / Destructive** | Validation errors, rejected change orders, overdue alerts | Rose (`rose-500` / `rose-600`) |
| **Success / Approved** | Approved deliverables, completed projects, active links | Emerald (`emerald-500` / `emerald-600`) |
| **Typography** | UI body & headings | `Inter` (`--font-inter`), `Space Grotesk` (`--font-space-grotesk`) |

---

## 4. Client / Firm & Review Portal Functional Requirements

### 4.1 Homepage / Landing Specification

**Objective:** Communicate Archvizon's scope-control and client-review value proposition and convert studios/firms into registered workspaces.

| Section | Requirements |
|---|---|
| **Header / Navbar** | Brand logo, navigation links, Theme toggle, Sign In & Create Workspace CTAs |
| **Hero Section** | Primary headline on eliminating uncontrolled revisions, concise subcopy, primary & secondary CTAs |
| **4-Question Workflow** | Explains Agreement → Pinned Feedback → Scope & Change Orders → Final Approval |
| **Core Capabilities** | Highlights CGI Rendering, Manual Virtual Staging, Virtual Walkthroughs, Private Review Links |
| **Zero-Login Review Highlight** | Explains `/review/[token]` client experience |
| **Footer** | Brand summary, navigation links, copyright & legal anchors |

**Interaction Specification:**
- Clicking *Create Workspace* opens `/register`.
- Clicking *Sign In* opens `/login`.
- Authenticated users visiting `/` see quick navigation to `/dashboard`.

### 4.2 Registration, Authentication & Workspace Isolation

- **Firm / Studio Registration (`POST /api/v1/auth/register-firm`):**
  - Creates an isolated `Workspace`, an `Organization`, and the primary owner `User` account (`role: 'FIRM_OWNER'` by default from `/register`; backend validator supports `FIRM_OWNER` or `PROJECT_MANAGER`).
  - Required fields: `firmName` (2–150 chars), `name` (2–100 chars), `email` (unique normalized email), `password` (min. 8 chars).
  - Optional fields: `organizationType` (`ARCHITECTURAL_FIRM`, `DEVELOPER`, `INTERIOR_STUDIO`, `MARKETING_AGENCY`, `OTHER`), `phone`, `city`, `country`.
  - Sets HTTP-only `archvizon_token` cookie (and returns JWT for `Authorization: Bearer` header usage).
  - Triggers best-effort email verification token generation.
- **Client Invitation Acceptance (`POST /api/v1/auth/accept-client-invite`):**
  - Accessible via `/register?clientInvite=<token>` for invited client project access.
- **Login (`POST /api/v1/auth/login`):**
  - Verifies email + bcrypt password hash; blocks non-`ACTIVE` accounts (`403`) and `SUSPENDED` workspaces (`403`).
- **Password Reset (`forgot-password` / `reset-password`):**
  - Generates SHA-256 hashed 1-hour token; returns ambiguous success message to prevent email enumeration; suppresses raw token in production responses.
- **Profile & Session:** `GET /api/v1/auth/me`, `PATCH /api/v1/auth/profile`, `POST /api/v1/auth/logout`.

### 4.3 Firm Owner Dashboard Specification

- Displays KPI summary cards: Total Projects, Active Production, Awaiting Review/Action, Completed.
- Search bar (by project name, `projectCode`, or location) and status filter dropdown.
- Quick action button to launch `/projects/new`.
- Displays pending clarifications, active review links, and recent project updates.
- Dedicated tab for **Firm Workspace & Staff** management (`OrganizationWorkspace`).

### 4.4 Project Intake & Service Request Creation

Clients/owners/managers create a project brief (`/projects/new`) with:
- **Core Details:** Project Name, Description, Property Type, Location, Target Deadline.
- **Requested Services (`ServiceRequest[]`):** One or more of:
  - `CGI_RENDERING` — Interior/exterior/aerial/day/night views, materials, lighting, camera angles, output resolution.
  - `VIRTUAL_STAGING` — Room type, preferred style, furniture requirements, color palette, retaining original source image.
  - `VIRTUAL_WALKTHROUGH` — Expected output (`WALKTHROUGH_VIDEO`, 360° panorama tour, or hosted tour link).
- **Save as Draft or Submit:** Owners may save as `DRAFT` (editable and deletable) before formally submitting (`SUBMITTED`) for PM review.

### 4.5 Original Project Agreement & Scope Rules

Stored directly on `Project.agreement`:

| Field | Type | Purpose |
|---|---|---|
| `budget` | Number | Agreed base project price |
| `currency` | String | Project currency code (e.g., `INR`, `USD`) |
| `agreedDeliverablesSummary` | String | Scope summary (e.g., *"5 exterior 4K CGI renders"*) |
| `includedRevisionRounds` | Number | Max included revision rounds before extra charges apply |
| `extraCameraAnglePrice` | Number | Agreed unit rate per additional camera angle |
| `majorChangePolicy` | String | Policy governing structural/design changes |
| `scopeRules` | String[] | Bulleted inclusions/exclusions |
| `clientName` | String | Primary client signatory |
| `lockedAt` / `lockedByName` | Date / String | Timestamped studio lock preventing non-admin edits (`403`) |
| `clientAccepted` / `clientAcceptedAt` / `clientAcceptedByName` | Boolean / Date / String | Formal client acceptance via authenticated workspace or `/review/[token]` |

All agreement updates and locks record before/after `diff` and `agreementDiff` snapshots inside `ActivityLog`.

### 4.6 File & Source Asset Management

- Every uploaded file creates an `Asset` document linked to `projectId`, `workspaceId`, optional `serviceRequestId`, and `uploadedBy`.
- Validates file **extension, MIME type, and maximum file size** (`MAX_UPLOAD_SIZE_MB`, default `50 MB`).
- Tracks `originalName`, `mimeType`, `size`, `category`, `version`, `visibility`, and `storageKey`.
- Binary contents are **never** stored in MongoDB and private source assets are **never** exposed via permanent public URLs.
- Deletion of source assets is restricted to `DRAFT` projects for non-admin users.

### 4.7 Deliverable Review, Pin-on-Image Feedback & Comparisons

- **Deliverable Gallery:** Shows all released deliverables (`reviewStatus !== 'PENDING_INTERNAL_REVIEW'` for clients/external reviewers).
- **Click-to-Pin Feedback (`PinnedRenderViewer`):**
  - Users click directly on an image render to drop a numbered pin recording percentage `(x, y)` coordinates, optional `locationLabel`, sequential `pinNumber`, and description.
  - Works identically for authenticated `FIRM_OWNER`/`PROJECT_MANAGER`/`ADMIN` and unauthenticated `/review/[token]` reviewers.
- **Version Comparison (`RenderVersionCompareModal`):**
  - Compares `v1` vs. `v2+` deliverables in the same version track (`parentDeliverableId`) using side-by-side or interactive split-slider mode.
- **Virtual Staging Before/After (`BeforeAfterComparison`):**
  - Pairs the delivered staged render with its linked `originalAssetId` photo for drag-slider inspection.
- **Walkthrough & 360° Viewing:**
  - `WalkthroughPlayer` plays supported walkthrough videos or renders approved `hostedTourUrl` links.
  - `PanoramaViewer` displays interactive 360° equirectangular scenes.
  - Unsupported CAD/BIM formats are explicitly documented in `FormatLimitationsModal`.

### 4.8 Change Orders & Additional Work Proposals

#### 4.8.1 Revision Classification Flow
Every `RevisionRequest` can be assessed by a `PROJECT_MANAGER` or `ADMIN` into:
1. **`INCLUDED`** — Covered by the original agreement and remaining included revision rounds.
2. **`STUDIO_CORRECTION`** — Internal mistake/glitch fixed by the studio at no charge (does not consume a round).
3. **`ADDITIONAL_WORK`** — Out-of-scope request requiring `additionalCost`, optional `deadlineImpactDays`, and `assessmentReason`.
   - When new deliverable versions exceed `agreement.includedRevisionRounds`, the backend automatically flags revisions as `ADDITIONAL_WORK` (`exceededIncludedRounds: true`).

#### 4.8.2 Change Order Form Specification

| Field | Type | Validation |
|---|---|---|
| `title` | Text | Required |
| `reason` | Rich Text / Textarea | Required |
| `revisionRequestIds` | ObjectId[] | Linked `ADDITIONAL_WORK` revision IDs |
| `currency` | String | Inherited from project agreement |
| `originalProjectPrice` | Number | Derived server-side from `agreement.budget` |
| `additionalAmount` | Number | Required, `>= 0` |
| `revisedProjectPrice` | Number | Calculated server-side (`original + additional`) |
| `deadlineImpactDays` | Number | Optional, `>= 0` |

#### 4.8.3 Edge Cases & Error Scenarios
- Client attempts to pin or respond with a revoked/rotated `/review/[token]` → `403` / `404` error.
- Artist attempts to view or respond to an `ADDITIONAL_WORK` revision before linked `ChangeOrder` is `APPROVED` → filtered out of list & blocked (`403`).
- `ChangeOrder` is `APPROVED` with `deadlineImpactDays > 0` → `Project.deadline` is automatically extended and both `previousDeadline` and `newDeadline` are logged in `ActivityLog`.
- Duplicate submission or invalid state transition (e.g., responding to an already `APPROVED`/`REJECTED` Change Order) → rejected (`400` / `409`).
- Non-admin attempts to edit a locked `agreement` → blocked (`403`).

### 4.9 Deliverable Approval & Final Download Lifecycle

- **Approval (`POST /api/v1/deliverables/:id/approve` or `/review/:token/deliverables/:id/approve`):**
  - Records `approvedBy` (or `approvedByName` for token portal) and `approvedAt` timestamp.
  - Uses track-level latest-version validation (`getLatestDeliverablePerTrack` grouped by `parentDeliverableId || _id`).
  - Only the latest version in a track can be approved; prior versions remain immutable for audit history.
- **Controlled Download:**
  - During review, previews serve optimized thumbnails (`?variant=thumb`) and tiled Archvizon watermarks.
  - Authorized downloads stream clean, full-resolution original binaries through Express (`streamFileResponse`).
- **Project Completion (`POST /api/v1/projects/:projectId/complete`):**
  - Blocked until all required latest-track deliverables are approved.

### 4.10 Notifications, Comments & Email Communication

- **In-App Notifications:** Generated on project submission, assignment/reassignment, status transitions, clarification requests, new deliverables, revision requests/responses, Change Order proposals/decisions, and approvals. Polled via `NotificationBell` (every 30s).
- **Comments:** Attached to `projectId` and optional `deliverableId`; supports `isInternal: true` (studio-only notes hidden from `FIRM_OWNER` and `/review/[token]`).
- **Transactional Emails (Optional SMTP via `nodemailer`):**
  - Review link delivery (`sendReviewLinkEmail`).
  - Change Order created & decision notifications (`sendChangeOrderCreatedEmail`, `sendChangeOrderDecisionEmail`).
  - Password reset emails (`sendPasswordResetEmail`).
  - Verification emails (`sendVerificationEmail`).
  - Gracefully simulates (`{ sent: false, simulated: true }`) when SMTP credentials are not configured.

---

## 5. Studio Operations, Artist & Admin Requirements

### 5.1 Project Manager & Admin Dashboards

Key metrics surfaced on `ManagerDashboard`, `AnalyticsDashboard`, and `AdminDashboard`:
- Total projects, active production count, pending review count, overdue/deadline-risk projects.
- Pipeline distribution chart across all 12 project statuses.
- Service demand breakdown (`CGI_RENDERING`, `VIRTUAL_STAGING`, `VIRTUAL_WALKTHROUGH`).
- Artist velocity & workload (assigned active projects, uploaded deliverables, resolved revisions).
- Recent activity and pending approvals queue.
- Admin-only: User directory with role/status controls and live `/api/v1/health` diagnostic panel.

### 5.2 Project Status Lifecycle & Transition Rules

All status transitions are centrally validated on the backend (`ALLOWED_TRANSITIONS` in `backend/src/constants/projectStatuses.js`):

| Status | Meaning | Primary Actor |
|---|---|---|
| `DRAFT` | Project created by owner, not yet submitted | `FIRM_OWNER` |
| `SUBMITTED` | Brief submitted for studio intake review | `FIRM_OWNER` |
| `UNDER_REVIEW` | PM is reviewing brief, agreement, and source files | `PROJECT_MANAGER` / `ADMIN` |
| `AWAITING_INFORMATION` | Clarification or missing files requested from client | `PROJECT_MANAGER` / `ADMIN` |
| `ASSIGNED` | Production team/artist assigned | `PROJECT_MANAGER` / `ADMIN` |
| `IN_PROGRESS` | Active rendering/staging/walkthrough work underway | `PROJECT_MANAGER` / `ADMIN` |
| `INTERNAL_REVIEW` | Studio QA checking drafts before client release | `PROJECT_MANAGER` / `ADMIN` |
| `CLIENT_REVIEW` *(or `OWNER_REVIEW`)* | Released deliverables awaiting client feedback | `PROJECT_MANAGER` / `ADMIN` |
| `REVISION_REQUESTED` | Client submitted revision pins/requests | Client / System |
| `APPROVED` | Required latest-track deliverables approved | `FIRM_OWNER` / Review Portal |
| `COMPLETED` | All required deliverables approved and delivered | `PROJECT_MANAGER` / `FIRM_OWNER` / `ADMIN` |
| `CANCELLED` | Project cancelled by authorized user | Authorized User |

> `FIRM_OWNER` is explicitly blocked from triggering studio-internal status transitions (`UNDER_REVIEW`, `AWAITING_INFORMATION`, `ASSIGNED`, `IN_PROGRESS`, `INTERNAL_REVIEW`, `OWNER_REVIEW`, `COMPLETED`).

### 5.3 Team Assignment & Production Management

- PMs, Admins, and project owners (within their project scope) can assign and remove `VISUALIZATION_ARTIST` and `PROJECT_MANAGER` users via `Assignment` records.
- Compound unique index on `(projectId, assignedTo, serviceRequestId)` prevents duplicate assignments.
- Artists can **only** view and act on projects where an active `Assignment` record links them to `projectId`.

### 5.4 Deliverable & Version Management

| Field | Type | Mandatory |
|---|---|---|
| `title` | Text | Yes |
| `deliverableType` | Dropdown (`IMAGE_RENDER`, `STAGED_IMAGE`, `WALKTHROUGH_VIDEO`, `PANORAMA_360`, `HOSTED_TOUR`, etc.) | Yes |
| `file` | Binary Upload (or `hostedTourUrl` for hosted tours) | Yes (unless hosted URL) |
| `parentDeliverableId` | ObjectId Reference (for `v2+` versions) | Auto-linked on new version |
| `originalAssetId` | ObjectId Reference (for staging Before/After) | Where applicable |
| `reviewStatus` | Dropdown (`PENDING_INTERNAL_REVIEW` / `READY_FOR_OWNER`) | Yes |
| `notes` | Textarea | Optional |

- Every new iteration preserves the prior version; submitted or approved deliverables are **never silently overwritten**.
- Raster uploads trigger automated WebP thumbnail generation and tiled preview watermarking via `sharp`.

### 5.5 Organization, Workspace & Member Management

- Each studio/firm operates inside an isolated `Workspace` (`branding: { brandName, logoUrl, primaryColor }`, `plan`, `status`, `ownerId`) and `Organization`.
- Organization owners (`FIRM_OWNER` or `ADMIN`) can provision or invite `VISUALIZATION_ARTIST` and `PROJECT_MANAGER` accounts, toggle member roles, and remove members via `OrganizationWorkspace`.

### 5.6 Production Analytics & Commercial Reporting

- Pipeline overview KPIs & status distribution.
- Service category demand metrics.
- Artist performance / turnaround velocity.
- Deadline risk alerts (approaching or overdue projects).
- Per-project `computeCommercialSummary` combining `agreement.budget`, approved `ChangeOrder` totals, revised project price, and included revision rounds used vs. remaining.

### 5.7 Content, Service Catalog & Platform Settings

- Service types (`CGI_RENDERING`, `VIRTUAL_STAGING`, `VIRTUAL_WALKTHROUGH`) and supported file-type policies.
- Studio branding (`brandName`, `logoUrl`, `primaryColor`) reflected dynamically on `/review/[token]`.
- Upload limits (`MAX_UPLOAD_SIZE_MB`) and storage driver (`local` vs. `s3`) configured via environment variables.
- Legacy/de-scoped modules (`/scenes`, `/catalog`, `/staging`, `/render(s)`) are gated behind `ENABLE_LEGACY_STUDIO` feature flag.

### 5.8 Roles and Permissions Matrix (RBAC)

| Capability | `FIRM_OWNER` | `PROJECT_MANAGER` | `VISUALIZATION_ARTIST` | `ADMIN` | `/review/[token]` |
|---|:---:|:---:|:---:|:---:|:---:|
| Create Project & Agreement | Own/Org | Yes | No (`403`) | Yes | No |
| Edit Project & Agreement (unlocked) | Own/Org | Yes | No (`403`) | Yes | No |
| Edit Locked Agreement | No (`403`) | No (`403`) | No (`403`) | Yes | No |
| Submit `DRAFT` Brief | Own | Yes | No (`403`) | Yes | No |
| Manage Team Assignments | Own/Org | Yes | No (`403`) | Yes | No |
| Upload Deliverables / Versions | No (`403`) | No (`403`) | Assigned Only | Yes | No |
| Release Internal Drafts | No (`403`) | Yes | Assigned* | Yes | No |
| View `PENDING_INTERNAL_REVIEW` | No (`403`) | Yes | Assigned | Yes | No |
| Submit Revision / Image Pin | Own | Yes | No (`403`) | Yes | Active Token |
| Classify Revision (`assess`) | No (`403`) | Yes | No (`403`) | Yes | No |
| Create Change Order | No (`403`) | Yes | No (`403`) | Yes | No |
| View Change Orders | Own/Org | Yes | Hidden (`403`) | Yes | Active Token |
| Approve / Reject Change Order | Own/Org | No (`403`) | No (`403`) | Yes | Active Token |
| Respond to Revision | No (`403`) | Yes | Assigned + Approved CO | Yes | No |
| Approve Deliverable | Own | No (`403`) | No (`403`) | Yes | Active Token |
| Complete Project | Own/Org | Yes | No (`403`) | Yes | No |
| Delete Project (non-DRAFT) | No (`403`) | No (`403`) | No (`403`) | Yes | No |
| Global User Roles / Status | No (`403`) | No (`403`) | No (`403`) | Yes | No |

*\*Backend allows assigned artist in `MANAGE` check; frontend restricts release UI to `PROJECT_MANAGER` and `ADMIN`.*

---

## 6. Technical Architecture and System Design

### 6.1 Technology Stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js `14.2.24` (App Router), React `18.3.1`, JavaScript |
| **Styling & Icons** | Tailwind CSS `3.4.17`, `lucide-react` |
| **Backend** | Node.js, Express.js |
| **API Style** | Versioned RESTful JSON + Multipart API (`/api/v1`) |
| **Database & ODM** | MongoDB, Mongoose 8 |
| **Authentication** | JWT (`jsonwebtoken`, HTTP-only cookie + `Authorization: Bearer`) + `bcryptjs` |
| **Validation** | `express-validator` |
| **File Storage** | Local disk (`backend/uploads`) or S3-compatible (`@aws-sdk/client-s3` — AWS S3 / Cloudflare R2) |
| **Image Processing** | `sharp` (WebP thumbnails & preview watermarking) |
| **Email** | `nodemailer` (optional SMTP) |
| **Frontend Hosting** | Vercel (`frontend/vercel.json`) |
| **Backend Hosting** | Render (`render.yaml`, Node service) |
| **Local Dev Infra** | Docker Compose (`docker-compose.yml` — MongoDB + Mongo Express) |

> **Architecture Boundary:** Next.js handles UI rendering and client navigation only. All business logic, database access, authentication, RBAC, validation, and file streaming reside strictly in the Express backend.

### 6.2 System Architecture Diagram

```mermaid
flowchart LR
    Browser["Web Browser (Desktop / Tablet / Mobile)"] -->|HTTPS| Next["Next.js 14 Frontend (App Router)"]
    Browser -->|REST /api/v1 JSON + Multipart| Express["Express.js API Server"]
    Next -->|NEXT_PUBLIC_API_URL| Express
    Express --> MW["Middleware: Helmet, CORS, Rate Limit, Auth, RBAC, Validation"]
    MW --> Svc["Service Layer (Business Logic & State Machine)"]
    Svc -->|Mongoose ODM| Mongo[("MongoDB")]
    Svc -->|STORAGE_PROVIDER=local| LocalFS[("Local Persistent Disk")]
    Svc -->|STORAGE_PROVIDER=s3| S3[("S3 / Cloudflare R2")]
    Svc -->|sharp| ImgProc["Thumbnail & Watermark Pipeline"]
    Svc -->|Optional SMTP| Mail["Nodemailer Email Service"]
```

### 6.3 Frontend & Backend Application Structure

#### Frontend (`frontend/src/`)

| Layer | Responsibility |
|---|---|
| `app/` | App Router pages (`/`, `/login`, `/register`, `/dashboard`, `/projects/new`, `/projects/[id]`, `/review/[token]`, `/reset-password`) |
| `components/` | Reusable feature UI (`dashboard/`, `projects/`, `deliverables/`, `revisions/`, `changeOrders/`, `walkthrough/`, `organization/`, `analytics/`, `review/`, `common/`) |
| `contexts/` | `AuthContext` (session hydration via `/auth/me`) & `ThemeContext` (dark/light mode) |
| `services/` | Centralized API client (`api.js`) & domain modules (`authService`, `projectService`, `deliverableService`, `revisionService`, `changeOrderService`, `reviewPortalService`, etc.) |
| `utils/` | Shared helpers (e.g., `assetUrl.js`) |

#### Backend (`backend/src/`)

| Layer | Responsibility |
|---|---|
| `routes/` | Endpoint definitions, middleware wiring (`auth`, `rbac`, `rateLimiter`, `validate`, `upload`) |
| `controllers/` | Request parsing, calling service methods, returning standardized JSON envelopes |
| `services/` | Core domain logic, state-machine enforcement, tenant isolation, storage & email orchestration |
| `models/` | Mongoose schemas, validation rules, and indexes |
| `middleware/` | `auth.js`, `rbac.js`, `rateLimiter.js`, `upload.js`, `validate.js`, `errorHandler.js` |
| `validators/` | `express-validator` schemas per route group |
| `constants/` | `roles.js`, `projectStatuses.js`, `planLimits.js` |
| `utils/` | `workspaceAccess.js`, `commercialSummary.js`, `revisionHelpers.js`, `streamResponse.js`, `token.js`, `response.js`, `seed.js` |

### 6.4 API Integration & Endpoint Specification

All endpoints sit under `/api/v1` and return standardized envelopes:
- **Success:** `{ "success": true, "message": "...", "data": {} }`
- **Error:** `{ "success": false, "message": "...", "errors": [] }`

| Route Group | Base Path | Key Purpose |
|---|---|---|
| **Health** | `/api/v1/health` | DB connectivity, uptime, storage provider, SMTP status |
| **Auth** | `/api/v1/auth` | Register firm, login, logout, `/me`, profile, password reset, email verify, accept client invite |
| **Users** | `/api/v1/users` | User directory, lookup, role & account-status updates (`ADMIN`) |
| **Organizations** | `/api/v1/organizations` | Organization profile, invite/provision team members, toggle roles |
| **Projects** | `/api/v1/projects` | CRUD, submit, duplicate, status transition, clarification, agreement lock, review link, complete |
| **Assets** | `/api/v1/assets` | Authenticated source asset download & deletion (`DRAFT` guard) |
| **Deliverables** | `/api/v1/deliverables` | Upload `v1`/`v2+`, release QA draft, preview (`?variant=thumb`), download, approve |
| **Revisions** | `/api/v1/revisions` | Submit pin feedback, studio scope assessment, artist response |
| **Change Orders** | `/api/v1/change-orders` | Create priced extra-work proposals, list, client approve/reject |
| **Review Portal** | `/api/v1/review/:token` | Token-gated read, preview, download, original comparison, pin submit, agreement accept, CO decision, approve |
| **Comments** | `/api/v1/comments` | Project/deliverable comments (`isInternal` supported for staff) |
| **Notifications** | `/api/v1/notifications` | User notification feed & mark-read actions |
| **Analytics** | `/api/v1/analytics` | Pipeline KPIs, status distribution, artist velocity, deadline risks |
| **Events** | `/api/v1/events` | Real-time/activity event endpoints |
| **Payments** | `/api/v1/payments` | Payment integration endpoints (stub/future checkout expansion) |
| **Legacy (Gated)** | `/scenes`, `/catalog`, `/staging`, `/render(s)` | Disabled (`404`) unless `ENABLE_LEGACY_STUDIO=true` |

### 6.5 Data Ownership and Database Design

```mermaid
erDiagram
    Workspace ||--o{ User : isolates
    Workspace ||--o{ Organization : isolates
    Workspace ||--o{ Project : isolates
    Organization ||--o{ User : members
    User ||--o{ Project : owns
    Project ||--o{ ServiceRequest : requests
    Project ||--o{ Asset : stores
    Project ||--o{ Assignment : allocates
    Project ||--o{ Deliverable : produces
    Deliverable ||--o{ Deliverable : "parentDeliverableId"
    Asset ||--o| Deliverable : backs
    Deliverable ||--o{ RevisionRequest : receives
    Project ||--o{ ChangeOrder : proposes
    ChangeOrder ||--o{ RevisionRequest : bundles
    Project ||--o{ Comment : discusses
    Project ||--o{ ActivityLog : audits
    User ||--o{ Notification : receives
```

| Collection | Primary Owner / Purpose |
|---|---|
| `workspaces` | Multi-tenant isolation boundary, branding, plan, status |
| `users` | Accounts, hashed passwords, roles, `accountStatus`, `workspaceId` |
| `organizations` | Firm/studio profile, contact details, `memberIds` |
| `projects` | Brief, `agreement`, `status`, `deadline`, `reviewToken`, `clarificationRequest` |
| `servicerequests` | Requested services (`CGI_RENDERING`, `VIRTUAL_STAGING`, `VIRTUAL_WALKTHROUGH`) |
| `assets` | Private file metadata & `storageKey` (never binary blobs) |
| `assignments` | Unique `(projectId, assignedTo, serviceRequestId)` team allocations |
| `deliverables` | Versioned outputs, `parentDeliverableId`, `reviewStatus`, approval metadata |
| `revisionrequests` | Pin `(x, y)` annotations, `assessment`, cost & deadline impact |
| `changeorders` | Priced extra-work proposals, `original/additional/revised` totals, decision status |
| `comments` | Project/deliverable discussions (`isInternal` flag) |
| `notifications` | Recipient-scoped in-app alerts |
| `activitylogs` | Immutable audit trail with `diff` / `agreementDiff` metadata |
| `clientinvites` | Tokenized client project invitations |
| `emailoutboxes` | Email dispatch tracking/outbox records |
| `ratelimits` | Rate limiting state records |

### 6.6 File Storage & Media Processing Integration

- **Local Mode (`STORAGE_PROVIDER=local`):** Multer saves uploads under `UPLOAD_DIR` (`backend/uploads/projects/<projectId>/...`); `Asset.storageKey` stores the relative key.
- **S3 / Cloudflare R2 Mode (`STORAGE_PROVIDER=s3`):** Uploads stream to bucket via `PutObjectCommand`, temp files are unlinked, reads stream via `GetObjectCommand`, deletes execute `DeleteObjectCommand`.
- **Image Processing (`imageProcessingService.js` + `sharp`):**
  - Generates lightweight WebP thumbnails (`?variant=thumb`) for fast gallery rendering.
  - Injects tiled watermark overlays on preview streams while preserving unmodified clean originals for authorized final downloads.
- **Upload Controls:** Configurable `MAX_UPLOAD_SIZE_MB` (default `50 MB`), strict extension and MIME allowlists.

### 6.7 Authentication, Token & Review-Link Security Flow

1. **Authenticated Requests:** JWT verified via `Authorization: Bearer <token>`, HTTP-only `archvizon_token` cookie, or `?token=` (media preview tags). Middleware loads `User`, verifies `accountStatus === 'ACTIVE'`, and verifies `Workspace.status !== 'SUSPENDED'`.
2. **Tenant Isolation:** `assertWorkspaceAccess` checks `user.workspaceId === resource.workspaceId` on every protected lookup/mutation (`403` on mismatch).
3. **External Review Portal:** `reviewToken` is a cryptographically random 48-character hex string stored uniquely on `Project`. Links can be disabled (`reviewLinkEnabled: false`) or rotated instantly. Token routes strip `PENDING_INTERNAL_REVIEW` deliverables, `isInternal: true` comments, internal team assignments, and source CAD files.

### 6.8 Notification & Transactional Email Integration

Supported email triggers via `nodemailer`:
- Account email verification.
- Password reset instructions (token suppressed in production responses).
- Private client review link email.
- Change Order created notification to project owner.
- Change Order approved/rejected decision notification.

---

## 7. Non-Functional Requirements

### 7.1 Performance Requirements

| Metric | Initial Target |
|---|---|
| **Largest Contentful Paint (LCP)** | ≤ 2.5 seconds |
| **Interaction to Next Paint (INP)** | ≤ 200 milliseconds |
| **Cumulative Layout Shift (CLS)** | ≤ 0.1 |
| **Gallery Media Loading** | WebP thumbnails (`?variant=thumb`) & lazy loading |
| **Full-Resolution Downloads** | Streamed via Express without buffering entire file in RAM |
| **Dashboard APIs** | Paginated; never embed full-resolution binary data |
| **Responsive Behaviour** | Zero horizontal overflow across 320 px – 1920 px |
| **API Error Handling** | User-friendly loading, empty, success, and error states |

### 7.2 Security Requirements

- HTTPS enforced in production across frontend and backend.
- Password hashing with `bcryptjs`; `passwordHash` excluded by default (`select: false`).
- Three-layer authorization: `authenticate` → `authorize` RBAC → service-layer `assertWorkspaceAccess` & resource ownership checks.
- Input validation on all route params, query strings, and request bodies (`express-validator`).
- MongoDB `ObjectId` validation before database queries.
- Strict CORS origin allowlist (`CLIENT_URL`) and `helmet` security headers.
- Sliding-window rate limiting on auth (`authLimiter`) and public review routes (`reviewLimiter`).
- Identity fields (`uploadedBy`, `approvedBy`, `assessedBy`, `authorId`) always derived server-side from `req.user` (never trusted from client payloads).
- Production responses never expose stack traces, JWT secrets, or SMTP/S3 credentials.

### 7.3 Accessibility Requirements

- Readable color contrast in both Light and Dark themes.
- Full keyboard navigation and visible focus indicators.
- Semantic HTML labels, ARIA attributes on icon-only buttons (e.g., show/hide password), and screen-reader-friendly controls.
- Alt text on informative renders and thumbnails.
- Clear inline validation and error banner messaging.
- Adequate touch-target sizing on mobile viewports.

### 7.4 SEO Requirements

Applies to public pages (`/`, `/login`, `/register`):
- Descriptive page `<title>` and `<meta name="description">` tags.
- Open Graph / social sharing metadata.
- Clean canonical URLs and semantic heading hierarchy.
- `robots.txt` blocking authenticated dashboards and private `/review/[token]` URLs from search engine indexing.
- `noindex` meta/header rules on private token-gated review portals.

### 7.5 Legal, Privacy & Intellectual Property Requirements

- **IP & Confidentiality:** Client architectural drawings, source CAD models, and unreleased renders are private per `Workspace` and must never be publicly indexed or cross-exposed.
- **Auditability:** All agreement locks, client acceptances, Change Order decisions, and deliverable approvals must preserve immutable timestamps and actor metadata.
- **Data Protection:** Support Privacy Policy, Terms of Service, Data Retention rules, and explicit user consent where required.
- **Credential Hygiene:** Secrets managed strictly via environment variables; zero secrets committed to Git.

---

## 8. QA, Testing and Deployment

### 8.1 Testing Strategy

| Testing Type | Purpose |
|---|---|
| **Unit Testing** | Verify isolated services, state transitions, commercial calculations, and helpers |
| **Integration Testing** | Verify Express API routes, auth/RBAC middleware, validation, and MongoDB interactions |
| **Functional Testing** | Verify end-to-end project lifecycle, pin reviews, change orders, and approvals |
| **Security & Tenant Testing** | Verify cross-workspace isolation (`403`), role guards, and hidden draft/internal-comment filtering |
| **Upload & Media Testing** | Verify extension/MIME/size limits, thumbnail generation, watermarking, and clean download streaming |
| **UI & Responsive Testing** | Verify Light/Dark themes and layout integrity from 320 px to 1920 px |
| **UAT** | Verify business requirements with studio leads and real estate clients |

### 8.2 Test Case Specifications

#### TC-AUTH-001 — Firm Owner Registration & Workspace Isolation
- **Precondition:** Email does not exist in database.
- **Steps:**
  1. Open `/register`.
  2. Enter firm name, studio type, full name, email, and password (≥ 8 chars).
  3. Submit form.
- **Expected Result:** Creates isolated `Workspace`, `Organization`, and `User` with `role: 'FIRM_OWNER'`; sets JWT session and redirects to `/dashboard` (`FirmDashboard`).

#### TC-REVIEW-001 — Zero-Login Private Review Link & Pin Feedback
- **Precondition:** Project has at least one `READY_FOR_OWNER` deliverable and active `reviewToken`.
- **Steps:**
  1. Open `/review/[token]` in an incognito browser (no login).
  2. Inspect released deliverable (verify `PENDING_INTERNAL_REVIEW` drafts are absent).
  3. Click on the render image to drop a pin with a description and submit.
- **Expected Result:** Pin saves with percentage `(x, y)` coordinates, sequential `pinNumber`, and appears in the studio workspace's Revisions tab and `ActivityLog`.

#### TC-CO-001 — Additional Work Change Order Approval & Artist Unlock
- **Precondition:** Revision request exists on a released deliverable.
- **Steps:**
  1. PM assesses revision as `ADDITIONAL_WORK` with `additionalCost` and `deadlineImpactDays`.
  2. Verify assigned `VISUALIZATION_ARTIST` cannot see the revision.
  3. PM creates a `ChangeOrder` linking the revision.
  4. Client opens `/review/[token]` and approves the `ChangeOrder`.
- **Expected Result:** Revised project total updates (`Original + Extra`), `Project.deadline` extends by `deadlineImpactDays`, `ActivityLog` records before/after dates, and revision unlocks for the artist.

#### TC-APP-001 — Track-Level Deliverable Approval & Clean Download
- **Precondition:** Deliverable track has `v1` and `v2` (`v2` released).
- **Steps:**
  1. Client attempts to approve `v2`.
  2. Client downloads the final file.
- **Expected Result:** Approval records actor and timestamp on `v2`; preview shows watermarked WebP thumbnail; download streams unmodified clean high-resolution original.

### 8.3 User Acceptance Testing (UAT) Checklist

| Requirement | Expected Result | Status |
|---|---|---|
| **Registration & Login** | New signup creates `FIRM_OWNER` in isolated workspace | Pending |
| **Project Intake & Agreement** | Brief saves as `DRAFT`, submits cleanly, and locks agreement terms | Pending |
| **Deliverable Upload & QA Gate** | Artist uploads `v1`; hidden from client until PM releases it | Pending |
| **Private Review Portal** | `/review/[token]` works without login and respects revocation/rotation | Pending |
| **Pin-on-Image Feedback** | Click-to-pin stores accurate `(x, y)` coordinates on mobile & desktop | Pending |
| **Change Orders** | `ADDITIONAL_WORK` creates priced proposal, updates total & extends deadline on approval | Pending |
| **Before/After & Version Compare** | Split slider compares `v1` vs. `v2` and staging pairs smoothly | Pending |
| **RBAC & Tenant Isolation** | Users cannot access other workspaces, internal comments, or restricted actions | Pending |
| **Approval & Final Download** | Latest version approves cleanly and downloads full-res original | Pending |

### 8.4 Deployment Architecture

| Component | Target Platform | Key Configuration |
|---|---|---|
| **Frontend** | Vercel (`frontend/vercel.json`) | `NEXT_PUBLIC_API_URL` pointing to Express `/api/v1` |
| **Backend** | Render (`render.yaml`) | `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`, `STORAGE_PROVIDER=s3`, `healthCheckPath: /api/v1/health` |
| **Database** | MongoDB Atlas | Replica set with automated backups and IP/VPC allowlist |
| **Object Storage** | AWS S3 / Cloudflare R2 | Private bucket; credentials via Render env vars |
| **Local Development** | Docker Compose | MongoDB on `27017` + Mongo Express on `8081` |

---

## 9. Project Planning and Appendix

### 9.1 Project Roadmap

#### Phase 1 — Scope Lock & Product Alignment
- Finalize brand identity, color tokens, and exact registration role semantics (`FIRM_OWNER` vs. `PROJECT_MANAGER`).
- Lock supported file formats, max upload size policy, and retention rules per storage tier.
- Confirm initial service categories and legal policy pages (Privacy, Terms, IP Confidentiality).

#### Phase 2 — Core Infrastructure, Auth & Multi-Tenancy
- Stand up Express `/api/v1`, MongoDB/Mongoose, JWT + RBAC middleware, and `Workspace` tenant isolation.
- Configure S3/R2 object storage driver (`storageService.js`), `sharp` thumbnail/watermark pipeline, and optional SMTP (`emailService.js`).

#### Phase 3 — Frontend Design System & Workspace Shell
- Build Next.js 14 App Router shell, Tailwind light/dark design tokens, `AuthContext`, and centralized `services/`.
- Implement responsive dashboards for `FIRM_OWNER`, `PROJECT_MANAGER`, `VISUALIZATION_ARTIST`, and `ADMIN`.

#### Phase 4 — Core Visualization Workflow & Review Portal
- Build project intake + Original Agreement locking, asset uploads, versioned deliverable QA gate, and team assignments.
- Build `/review/[token]` zero-login portal, click-to-pin viewer, `v1` vs. `v2` & Before/After sliders, walkthrough/360° players, Change Orders, approvals, and analytics.

#### Phase 5 — QA, Performance Tuning & Production Launch
- Execute unit, integration, RBAC, and cross-workspace security test suites.
- Audit Core Web Vitals (LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.1), verify `robots.txt`/`noindex` rules on private routes.
- Deploy backend to Render, database to MongoDB Atlas, storage to S3/R2, frontend to Vercel; run UAT checklist and monitor `/api/v1/health`.

### 9.2 Risk Management

| Risk | Potential Impact | Mitigation |
|---|---|---|
| **Large file uploads timing out via Express** | Failed uploads for heavy 3D/BIM or 4K videos | Enforce configurable upload limits now; adopt presigned direct-to-S3 multipart uploads in next phase |
| **Local disk loss on ephemeral containers** | Uploaded renders/assets lost on redeploy | Use `STORAGE_PROVIDER=s3` (S3/R2) in production or attach a persistent volume |
| **Cross-tenant data leakage** | Client sees another studio's project or files | Enforce `assertWorkspaceAccess` + relationship checks in every service method and automated tests |
| **Accidental draft/internal note exposure** | Client views unfinished renders or studio notes | Filter `PENDING_INTERNAL_REVIEW` and `isInternal: true` strictly on the backend |
| **Review link forwarding** | Unauthorized external party accesses project | Support instant link revocation & rotation; watermark review previews |
| **Role confusion on public registration** | New signups land on wrong dashboard | Keep `/register` aligned to intended default role (`FIRM_OWNER`) and verify dashboard routing |

### 9.3 Open Questions

1. Should public `/register` strictly create `FIRM_OWNER` accounts only, or bring back a Studio (`PROJECT_MANAGER`) vs. Client Firm (`FIRM_OWNER`) selector?
2. Which payment gateway (Razorpay for India, Stripe for global, or both) will be prioritized for Milestone & Change Order payments?
3. What are the final maximum file-size tiers and retention windows for source CAD/3D files vs. final deliverables?
4. Will `Workspace.plan` enforce hard limits on active projects, storage GB, and internal seats at launch?
5. Should real-time updates (Socket.IO) replace 30-second notification polling in the next release?
6. Is WhatsApp Business notification integration required for Indian real estate clients?
7. Which interactive 3D formats (e.g., `.glb`/`.gltf`) are formally approved and supported for browser viewing?
8. Should SMTP email dispatch move to an asynchronous background job queue with retries (`EmailOutbox` worker)?
9. What legal/compliance terms (DPDP Act India, GDPR, NDA clauses) are required on `/review/[token]` and signup?
10. Should `FIRM_OWNER` accounts be able to invite external client reviewers with persistent logins in addition to `/review/[token]` links?

### 9.4 Glossary

| Term | Meaning |
|---|---|
| **PRD** | Product Requirements Document |
| **ArchViz** | Architectural Visualization (CGI rendering, staging, walkthroughs) |
| **CGI** | Computer-Generated Imagery |
| **MVP** | Minimum Viable Product |
| **SaaS** | Software as a Service |
| **RBAC** | Role-Based Access Control |
| **JWT** | JSON Web Token |
| **ODM** | Object Data Modeling (Mongoose for MongoDB) |
| **CO (Change Order)** | Formal priced proposal for out-of-scope (`ADDITIONAL_WORK`) requests |
| **QA Gate** | Internal review step (`PENDING_INTERNAL_REVIEW` → `READY_FOR_OWNER`) |
| **UAT** | User Acceptance Testing |
| **LCP / INP / CLS** | Core Web Vitals performance metrics |
| **CTA** | Call to Action |
| **CAD / BIM** | Computer-Aided Design / Building Information Modeling |

### 9.5 References

- **Frame.io:** https://frame.io/
- **MarkUp.io:** https://www.markup.io/
- **Krock.io:** https://krock.io/
- **Filestage:** https://filestage.io/
- **Ziflow:** https://www.ziflow.com/
- **Next.js Documentation:** https://nextjs.org/docs
- **Express.js Documentation:** https://expressjs.com/
- **MongoDB & Mongoose Documentation:** https://mongoosejs.com/docs/
- **Tailwind CSS Documentation:** https://tailwindcss.com/docs
- **Cloudflare R2 / AWS S3 SDK:** https://docs.aws.amazon.com/AWSJavaScriptSDK/v3/latest/

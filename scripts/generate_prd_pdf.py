# -*- coding: utf-8 -*-
"""
Archvizon Platform — Detailed Product Requirements Document (PRD) PDF Generator.
Styled after a modern editorial dark-teal & gold PRD with:
- Full-bleed dark teal cover page with circular accents and white metadata grid
- Multi-build Table of Contents with accurate page numbers and dot leaders
- Running headers & footers (suppressed on cover page)
- Crisp matplotlib vector-rendered PNG diagrams (sitemaps, lifecycle, wireframe,
  system architecture, ER diagram)
- Publication-quality tables, callout boxes, color swatches, and clean pagination.
"""

import os
import io
import math
from datetime import datetime

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch

from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import mm, inch
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_RIGHT, TA_JUSTIFY
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import (
    BaseDocTemplate,
    PageTemplate,
    Frame,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    PageBreak,
    KeepTogether,
    Image,
    Flowable,
    NextPageTemplate,
)
from reportlab.platypus.tableofcontents import TableOfContents

# ---------------------------------------------------------------------------
# Color Palette (matching editorial dark-teal & warm gold PRD identity)
# ---------------------------------------------------------------------------
TEAL_DARK = "#0f3f3c"       # Primary cover / H1 / table header
TEAL_MID = "#155e59"        # H2 / accents / circle overlays
TEAL_ACCENT = "#1d7a73"     # Brighter circle / badges
TEAL_SOFT = "#eaf4f3"       # Alternating table rows / callout bg
TEAL_BORDER = "#c6dedc"     # Subtle table borders
GOLD = "#e0a53a"            # Accent bar under cover label & H1
INK = "#1f2933"             # Primary body text
MUTED = "#52606d"           # Captions / headers / footers
LIGHT_RULE = "#d9e2ec"      # Divider rules
WHITE = "#ffffff"
ARCH_BLUE = "#0284c7"       # Archvizon app accent for swatches

PAGE_W, PAGE_H = A4  # 595.27 x 841.89 pt
MARGIN_L = 18 * mm
MARGIN_R = 18 * mm
MARGIN_T = 22 * mm
MARGIN_B = 18 * mm
CONTENT_W = PAGE_W - MARGIN_L - MARGIN_R

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.dirname(SCRIPT_DIR)
OUTPUT_PDF = os.path.join(REPO_ROOT, "Archvizon_PRD.pdf")


# ---------------------------------------------------------------------------
# High-DPI Diagram Generators (Matplotlib -> in-memory PNG BytesIO)
# ---------------------------------------------------------------------------
def _fig_to_image(fig, width_pt, max_height_pt=None):
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=220, bbox_inches="tight", pad_inches=0.08, facecolor=fig.get_facecolor())
    plt.close(fig)
    buf.seek(0)
    from PIL import Image as PILImage
    with PILImage.open(buf) as im:
        iw, ih = im.size
    buf.seek(0)
    aspect = ih / float(iw)
    w = width_pt
    h = w * aspect
    if max_height_pt and h > max_height_pt:
        h = max_height_pt
        w = h / aspect
    return Image(buf, width=w, height=h)


def make_client_sitemap_diagram():
    """Visual sitemap for Firm Owner / Client Workspace."""
    fig, ax = plt.subplots(figsize=(10, 5.2), facecolor="#f4f8f7")
    ax.set_xlim(0, 10)
    ax.set_ylim(0, 5.4)
    ax.axis("off")

    ax.text(5, 5.05, "FIRM OWNER / CLIENT WORKSPACE SITEMAP", ha="center", va="center",
            fontsize=13, fontweight="bold", color=TEAL_DARK, family="DejaVu Sans")

    def box(x, y, w, h, label, fc, tc="white", fs=7.8, bold=True, ec="none"):
        p = FancyBboxPatch((x - w/2, y - h/2), w, h,
                           boxstyle="round,pad=0.04,rounding_size=0.1",
                           facecolor=fc, edgecolor=ec, linewidth=0.9)
        ax.add_patch(p)
        ax.text(x, y, label, ha="center", va="center", fontsize=fs,
                fontweight="bold" if bold else "normal", color=tc)

    def line(x1, y1, x2, y2, c="#7b8794"):
        ax.plot([x1, x2], [y1, y2], color=c, linewidth=1.1, zorder=0)

    # Top flow
    box(5.0, 4.42, 2.2, 0.36, "Home ( / )", "#0284c7", fs=8.3)
    line(5.0, 4.24, 5.0, 3.96)
    box(5.0, 3.78, 2.8, 0.36, "Auth: Login / Register ( /register )", TEAL_MID, fs=8.0)
    line(5.0, 3.60, 5.0, 3.30)
    box(5.0, 3.12, 3.1, 0.36, "Firm Dashboard ( /dashboard )", TEAL_DARK, fs=8.4)

    # Branches from dashboard
    line(5.0, 2.94, 5.0, 2.66)
    line(1.6, 2.66, 8.4, 2.66)
    for bx in [1.6, 5.0, 8.4]:
        line(bx, 2.66, bx, 2.46)

    box(1.6, 2.28, 2.4, 0.36, "New Project ( /projects/new )", "#1d7a73", fs=7.4)
    box(5.0, 2.28, 2.8, 0.36, "Project Workspace ( /projects/[id] )", "#0369a1", fs=7.4)
    box(8.4, 2.28, 2.4, 0.36, "Workspace & Staff Tab", "#475569", fs=7.4)

    # Sub-tabs under Project Workspace
    line(5.0, 2.10, 5.0, 1.80)
    line(0.85, 1.80, 9.15, 1.80)
    tabs = [
        (0.85, "Agreement\n& Brief"),
        (2.04, "Renders &\nDeliverables"),
        (3.23, "Revisions\n(Pinned)"),
        (4.42, "Change\nOrders"),
        (5.61, "Feedback\nComments"),
        (6.80, "Source\nMaterials"),
        (7.99, "Team\nPanel"),
        (9.15, "Activity\nTimeline"),
    ]
    for tx, tlabel in tabs:
        line(tx, 1.80, tx, 1.60)
        box(tx, 1.32, 1.06, 0.50, tlabel, "#ffffff", tc=TEAL_DARK, fs=6.4, bold=True, ec="#9fb3c8")

    # External Review Portal callout at bottom
    line(2.04, 1.07, 2.04, 0.72, c=GOLD)
    line(2.04, 0.72, 3.0, 0.72, c=GOLD)
    box(5.0, 0.58, 8.2, 0.44,
        "External Client Review Portal ( /review/[token] )  —  Zero-Login  •  Pin  •  Approve CO  •  Download",
        "#d97706", tc="white", fs=7.1)

    return _fig_to_image(fig, CONTENT_W)


def make_studio_portal_sitemap():
    """Dark card grid sitemap for Studio PM & Visualization Artist Portal."""
    fig, ax = plt.subplots(figsize=(10, 4.8), facecolor="#111827")
    ax.set_xlim(0, 10)
    ax.set_ylim(0, 5.0)
    ax.axis("off")

    box = FancyBboxPatch((2.65, 4.25), 4.7, 0.46,
                         boxstyle="round,pad=0.04,rounding_size=0.08",
                         facecolor="#1f2937", edgecolor="#4b5563", linewidth=1.2)
    ax.add_patch(box)
    ax.text(5.0, 4.475, "Studio PM & Artist Portal Sitemap", ha="center", va="center",
            fontsize=11, fontweight="bold", color="#f9fafb")

    cards = [
        (0.35, 2.25, 3.0, 1.68, "#4f46e5", "Production Pipeline",
         ["• KPI Overview & Risk Alerts", "• Filter by Status / Service",
          "• Brief Triage & Clarification", "• 12-State Transitions"]),
        (3.5, 2.25, 3.0, 1.68, "#0f766e", "Deliverables & QA Gate",
         ["• Upload v1 / v2+ Renders", "• Internal Review Drafts",
          "• Watermark & WebP Thumbs", "• Release to Client Portal"]),
        (6.65, 2.25, 3.0, 1.68, "#0284c7", "Revisions & Scope",
         ["• Pin-on-Image Coordinates", "• INCLUDED / STUDIO_CORR",
          "• ADDITIONAL_WORK Pricing", "• Artist Visibility Gating"]),
        (0.35, 0.35, 3.0, 1.68, "#b45309", "Change Orders",
         ["• Original + Extra = Revised", "• Deadline Impact Days",
          "• Client Sign-off Tracking", "• Auto Deadline Extension"]),
        (3.5, 0.35, 3.0, 1.68, "#475569", "Team & Workspaces",
         ["• Assign Artists & PMs", "• Provision Member Accounts",
          "• Role Toggle (Artist / PM)", "• Org Profile & Branding"]),
        (6.65, 0.35, 3.0, 1.68, "#334155", "Analytics & Audit",
         ["• Pipeline Distribution", "• Service Demand Trends",
          "• Artist Turnaround Velocity", "• Immutable ActivityLog"]),
    ]

    for x, y, w, h, hdr, title, items in cards:
        bg = FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.02,rounding_size=0.08",
                            facecolor="#1f2937", edgecolor="#374151", linewidth=1.0)
        ax.add_patch(bg)
        hb = FancyBboxPatch((x, y + h - 0.38), w, 0.38, boxstyle="round,pad=0.01,rounding_size=0.07",
                            facecolor=hdr, edgecolor="none")
        ax.add_patch(hb)
        ax.text(x + 0.14, y + h - 0.19, title, ha="left", va="center",
                fontsize=8.4, fontweight="bold", color="white")
        for idx, it in enumerate(items):
            ax.text(x + 0.14, y + h - 0.62 - idx * 0.27, it, ha="left", va="center",
                    fontsize=7.3, color="#d1d5db")

    return _fig_to_image(fig, CONTENT_W)


def make_admin_nav_diagram():
    """Dark horizontal tree sitemap for Admin Panel."""
    fig, ax = plt.subplots(figsize=(10, 4.9), facecolor="#111827")
    ax.set_xlim(0, 10)
    ax.set_ylim(0, 5.1)
    ax.axis("off")

    root = FancyBboxPatch((0.25, 2.22), 1.15, 0.64,
                          boxstyle="round,pad=0.03,rounding_size=0.08",
                          facecolor="#1f2937", edgecolor="#6b7280", linewidth=1.2)
    ax.add_patch(root)
    ax.text(0.825, 2.54, "Admin\nPanel", ha="center", va="center",
            fontsize=8.5, fontweight="bold", color="white")

    groups = [
        (4.35, "#0f766e", "Dashboard", "System KPIs • Active Workspaces • Pending Alerts"),
        (3.55, "#0284c7", "Users & RBAC", "User Directory • Role Elevation • Suspend / Activate"),
        (2.75, "#4f46e5", "Projects Oversight", "Cross-Project Filter • Locked Agreements • Force Delete"),
        (1.95, "#b45309", "Workspaces & Orgs", "Tenant Isolation • Studio Branding • Plan Info"),
        (1.15, "#475569", "Health & Diagnostics", "MongoDB State • Storage Driver • SMTP Status"),
        (0.35, "#334155", "Security & Audit", "ActivityLogs • Rate Limits • Session Controls"),
    ]

    for gy, col, title, desc in groups:
        yc = gy + 0.27
        ax.annotate("", xy=(1.85, yc), xytext=(1.40, 2.54),
                    arrowprops=dict(arrowstyle="->", color="#6b7280", lw=1.0))
        gb = FancyBboxPatch((1.88, gy), 2.15, 0.54,
                            boxstyle="round,pad=0.02,rounding_size=0.08",
                            facecolor=col, edgecolor="none")
        ax.add_patch(gb)
        ax.text(2.955, yc, title, ha="center", va="center",
                fontsize=8.0, fontweight="bold", color="white")

        ax.annotate("", xy=(4.42, yc), xytext=(4.05, yc),
                    arrowprops=dict(arrowstyle="->", color="#6b7280", lw=1.0))
        db = FancyBboxPatch((4.45, gy), 5.30, 0.54,
                            boxstyle="round,pad=0.02,rounding_size=0.08",
                            facecolor="#1f2937", edgecolor="#374151", linewidth=0.9)
        ax.add_patch(db)
        ax.text(4.62, yc, desc, ha="left", va="center",
                fontsize=7.3, color="#e5e7eb")

    return _fig_to_image(fig, CONTENT_W)


def make_dashboard_wireframe():
    """Illustrative Studio / PM Dashboard layout mirroring reference PRD p.22."""
    fig = plt.figure(figsize=(10, 5.2), facecolor="#f8fafc")
    ax = fig.add_axes([0.01, 0.01, 0.98, 0.98])
    ax.set_xlim(0, 10)
    ax.set_ylim(0, 5.2)
    ax.axis("off")

    # Outer frame
    ax.add_patch(FancyBboxPatch((0.1, 0.1), 9.8, 5.0, boxstyle="round,pad=0.02,rounding_size=0.08",
                                facecolor="#ffffff", edgecolor="#cbd5e1", linewidth=1.2))
    # Sidebar
    ax.add_patch(FancyBboxPatch((0.1, 0.1), 1.95, 5.0, boxstyle="round,pad=0.0,rounding_size=0.05",
                                facecolor="#0f3f3c", edgecolor="none"))
    ax.text(1.07, 4.72, "ARCHVIZON", ha="center", va="center", fontsize=10, fontweight="bold", color="white")
    ax.text(1.07, 4.48, "Studio Panel", ha="center", va="center", fontsize=7, color="#99d5cf")

    nav = ["Production Pipeline", "Projects & Briefs", "Deliverables & QA", "Revisions & Pins",
           "Change Orders", "Team & Artists", "Analytics", "Settings"]
    for i, item in enumerate(nav):
        ny = 4.02 - i * 0.44
        if i == 0:
            ax.add_patch(FancyBboxPatch((0.22, ny - 0.14), 1.72, 0.29,
                                        boxstyle="round,pad=0.02,rounding_size=0.05",
                                        facecolor="#1d7a73", edgecolor="none"))
        ax.text(0.32, ny, item, ha="left", va="center", fontsize=7.2,
                fontweight="bold" if i == 0 else "normal", color="white" if i == 0 else "#cbd5e1")

    # Header bar
    ax.text(2.3, 4.72, "Production Dashboard", fontsize=12, fontweight="bold", color=TEAL_DARK, va="center")
    ax.text(2.3, 4.46, "Illustrative Studio Overview  •  Last 30 days", fontsize=7.2, color="#64748b", va="center")
    ax.add_patch(FancyBboxPatch((8.35, 4.52), 1.32, 0.30, boxstyle="round,pad=0.02,rounding_size=0.05",
                                facecolor="#f1f5f9", edgecolor="#cbd5e1", lw=0.8))
    ax.text(9.01, 4.67, "Last 30 days  ▾", ha="center", va="center", fontsize=6.9, color="#334155")

    # KPI Cards
    kpis = [
        ("Active Projects", "18", "+3 vs last month", TEAL_DARK),
        ("Pending Client Review", "7", "2 urgent deadlines", "#d97706"),
        ("Open Change Orders", "₹84,500", "4 awaiting sign-off", "#0284c7"),
        ("Approved Deliverables", "64", "94% on-time rate", "#059669"),
    ]
    for i, (lbl, val, sub, accent) in enumerate(kpis):
        kx = 2.28 + i * 1.88
        ax.add_patch(FancyBboxPatch((kx, 3.38), 1.74, 0.86, boxstyle="round,pad=0.02,rounding_size=0.06",
                                    facecolor="#f8fafc", edgecolor="#e2e8f0", lw=0.9))
        ax.add_patch(mpatches.Rectangle((kx, 4.19), 1.74, 0.05, facecolor=accent, edgecolor="none"))
        ax.text(kx + 0.12, 3.99, lbl, fontsize=6.6, color="#64748b", fontweight="bold")
        ax.text(kx + 0.12, 3.70, val, fontsize=11.5, color="#0f172a", fontweight="bold")
        ax.text(kx + 0.12, 3.49, sub, fontsize=6.1, color=accent)

    # Embedded Trend Chart (axes coords relative to figure)
    cax = fig.add_axes([0.26, 0.28, 0.44, 0.31])
    days = [1, 5, 10, 15, 20, 25, 30]
    vals = [14, 19, 17, 26, 31, 35, 42]
    cax.plot(days, vals, color=TEAL_MID, lw=2.0, marker="o", markersize=3.5)
    cax.fill_between(days, vals, color=TEAL_ACCENT, alpha=0.14)
    cax.set_title("Deliverables Reviewed (Last 30 Days)", fontsize=8.0, fontweight="bold", color=TEAL_DARK, loc="left")
    cax.tick_params(labelsize=6.5, colors="#64748b")
    cax.set_ylim(0, 50)
    cax.grid(axis="y", color="#e2e8f0", lw=0.6)
    cax.spines["top"].set_visible(False)
    cax.spines["right"].set_visible(False)
    cax.spines["left"].set_color("#cbd5e1")
    cax.spines["bottom"].set_color("#cbd5e1")

    # Right bar chart: Service Demand
    bax = fig.add_axes([0.75, 0.28, 0.21, 0.31])
    svcs = ["Walkthrough", "Staging", "CGI Render"]
    cnts = [9, 14, 34]
    bax.barh(svcs, cnts, color=["#d97706", "#0284c7", TEAL_MID], height=0.55)
    bax.set_title("Service Demand", fontsize=8.0, fontweight="bold", color=TEAL_DARK, loc="left")
    bax.tick_params(labelsize=6.5, colors="#334155")
    bax.spines["top"].set_visible(False)
    bax.spines["right"].set_visible(False)
    bax.spines["left"].set_color("#cbd5e1")
    bax.spines["bottom"].set_color("#cbd5e1")

    # Bottom Recent Projects strip
    ax.add_patch(FancyBboxPatch((2.28, 0.26), 7.39, 0.90, boxstyle="round,pad=0.02,rounding_size=0.06",
                                facecolor="#f8fafc", edgecolor="#e2e8f0", lw=0.9))
    ax.text(2.44, 0.97, "Recent Projects Requiring Action", fontsize=7.6, fontweight="bold", color=TEAL_DARK)
    rows = [
        ("AV-1042  Skyline Residences — Exterior CGI", "CLIENT_REVIEW", "2 new pins"),
        ("AV-1039  Palm Villa — Living Room Staging", "CHANGE_ORDER_PENDING", "+₹12,000"),
        ("AV-1035  Apex Tower — 360° Walkthrough", "INTERNAL_REVIEW", "QA release pending"),
    ]
    for idx, (name, st, note) in enumerate(rows):
        ry = 0.74 - idx * 0.20
        ax.text(2.44, ry, name, fontsize=6.7, color="#1e293b")
        ax.text(6.65, ry, st, fontsize=6.2, fontweight="bold", color="#0284c7")
        ax.text(8.45, ry, note, fontsize=6.3, color="#64748b")

    return _fig_to_image(fig, CONTENT_W)


def make_lifecycle_diagram():
    """12-State Project Lifecycle flowchart."""
    fig, ax = plt.subplots(figsize=(10, 3.6), facecolor="#f4f8f7")
    ax.set_xlim(0, 10)
    ax.set_ylim(0, 3.7)
    ax.axis("off")

    ax.text(5, 3.38, "ARCHVIZON 12-STATE PROJECT LIFECYCLE", ha="center", va="center",
            fontsize=11.5, fontweight="bold", color=TEAL_DARK)

    def node(x, y, w, h, text, fc, tc="white", fs=6.9):
        ax.add_patch(FancyBboxPatch((x - w/2, y - h/2), w, h,
                                    boxstyle="round,pad=0.03,rounding_size=0.08",
                                    facecolor=fc, edgecolor="none"))
        ax.text(x, y, text, ha="center", va="center", fontsize=fs, fontweight="bold", color=tc)

    def arrow(x1, y1, x2, y2, c="#475569"):
        ax.annotate("", xy=(x2, y2), xytext=(x1, y1),
                    arrowprops=dict(arrowstyle="->", color=c, lw=1.15))

    # Row 1
    r1 = [(0.9, "DRAFT", "#64748b"), (2.5, "SUBMITTED", "#0284c7"),
          (4.2, "UNDER_\nREVIEW", "#0369a1"), (5.9, "ASSIGNED", "#4f46e5"),
          (7.55, "IN_\nPROGRESS", TEAL_MID), (9.1, "INTERNAL_\nREVIEW", "#0f766e")]
    for i, (x, lbl, col) in enumerate(r1):
        node(x, 2.45, 1.24, 0.50, lbl, col)
        if i < len(r1) - 1:
            arrow(x + 0.65, 2.45, r1[i+1][0] - 0.65, 2.45)

    # Down turn
    arrow(9.1, 2.18, 9.1, 1.62)

    # Row 2 (right to left visually -> left to right flow clarity)
    node(9.1, 1.32, 1.28, 0.50, "CLIENT_\nREVIEW", "#d97706")
    arrow(8.42, 1.32, 7.38, 1.32)
    node(6.70, 1.32, 1.28, 0.50, "APPROVED", "#059669")
    arrow(6.02, 1.32, 4.98, 1.32)
    node(4.30, 1.32, 1.28, 0.50, "COMPLETED", TEAL_DARK)

    # Exception / loop nodes
    node(4.2, 0.48, 1.65, 0.46, "AWAITING_INFORMATION", "#b45309", fs=6.1)
    arrow(4.2, 2.18, 4.2, 0.74, c="#b45309")
    arrow(3.35, 0.48, 2.5, 0.48, c="#b45309")
    arrow(2.5, 0.48, 2.5, 2.18, c="#b45309")

    node(7.55, 0.48, 1.55, 0.46, "REVISION_REQUESTED", "#e11d48", fs=6.1)
    arrow(9.1, 1.05, 8.35, 0.60, c="#e11d48")
    arrow(7.55, 0.74, 7.55, 2.18, c="#e11d48")

    node(1.45, 1.32, 1.30, 0.46, "CANCELLED", "#334155", fs=6.6)
    ax.text(1.45, 0.96, "(Authorized exit from active states)", ha="center", fontsize=5.8, color="#64748b")

    return _fig_to_image(fig, CONTENT_W)


def make_system_architecture_diagram():
    """System Architecture Diagram (dark editorial box diagram)."""
    fig, ax = plt.subplots(figsize=(10, 4.9), facecolor="#0b1220")
    ax.set_xlim(0, 10)
    ax.set_ylim(0, 5.1)
    ax.axis("off")

    def layer(x, y, w, h, title, sub, fc="#111827", ec="#374151", tc="white", sc="#9ca3af"):
        ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.02,rounding_size=0.08",
                                    facecolor=fc, edgecolor=ec, lw=1.1))
        ax.text(x + w/2, y + h*0.62, title, ha="center", va="center",
                fontsize=8.6, fontweight="bold", color=tc)
        ax.text(x + w/2, y + h*0.30, sub, ha="center", va="center",
                fontsize=6.9, color=sc)

    def v_arrow(x, y1, y2):
        ax.annotate("", xy=(x, y2), xytext=(x, y1),
                    arrowprops=dict(arrowstyle="<->", color="#5eead4", lw=1.25))

    layer(2.8, 4.22, 4.4, 0.62, "Web Browser (Desktop / Tablet / Mobile)",
          "Studio Leads  •  Artists  •  Firm Owners  •  External /review/[token] Clients",
          fc="#162235", ec="#0284c7")
    v_arrow(5.0, 4.20, 3.88)

    layer(1.8, 3.24, 6.4, 0.62, "Next.js 14 Frontend Application (App Router)",
          "React 18  •  JavaScript  •  Tailwind CSS  •  AuthContext  •  Services Layer  •  Vercel",
          fc="#0f3f3c", ec="#2dd4bf")
    v_arrow(5.0, 3.22, 2.90)
    ax.text(5.2, 3.06, "HTTPS REST JSON / Multipart  (/api/v1)", fontsize=6.4, color="#5eead4", va="center")

    layer(1.2, 2.18, 7.6, 0.70, "Node.js + Express.js API Server (Render)",
          "Helmet  •  CORS  •  Rate Limiter  •  JWT Auth  •  RBAC  •  express-validator  •  Service Layer",
          fc="#172554", ec="#38bdf8")

    # Arrows to 4 infrastructure services
    for tx in [1.4, 3.8, 6.2, 8.6]:
        ax.annotate("", xy=(tx, 1.56), xytext=(tx, 2.16),
                    arrowprops=dict(arrowstyle="<->", color="#94a3b8", lw=1.1))

    layer(0.35, 0.76, 2.1, 0.78, "MongoDB Atlas", "Mongoose 8 ODM\n16 Domain Collections", fc="#14532d", ec="#4ade80")
    layer(2.75, 0.76, 2.1, 0.78, "Object Storage", "S3 / Cloudflare R2\nor Local Disk Volume", fc="#1e293b", ec="#94a3b8")
    layer(5.15, 0.76, 2.1, 0.78, "Media Pipeline", "sharp WebP Thumbs\n& Preview Watermarks", fc="#3b0764", ec="#c084fc")
    layer(7.55, 0.76, 2.1, 0.78, "SMTP / Email", "Nodemailer Optional\nReview & CO Alerts", fc="#78350f", ec="#fbbf24")

    ax.text(5.0, 0.32, "Architecture Boundary: Next.js renders UI only — all business logic, DB access, auth & streaming live in Express.",
            ha="center", va="center", fontsize=6.8, color="#94a3b8", style="italic")

    return _fig_to_image(fig, CONTENT_W)


def make_er_diagram():
    """Core MongoDB / Mongoose Entity-Relationship Diagram."""
    fig, ax = plt.subplots(figsize=(10, 4.9), facecolor="#f8fafc")
    ax.set_xlim(0, 10)
    ax.set_ylim(0, 5.1)
    ax.axis("off")

    ax.text(5.0, 4.80, "CORE MONGODB DATA MODEL & RELATIONSHIPS", ha="center", va="center",
            fontsize=11.5, fontweight="bold", color=TEAL_DARK)

    def ent(x, y, w, h, title, fields, hdr=TEAL_DARK):
        ax.add_patch(FancyBboxPatch((x - w/2, y - h/2), w, h,
                                    boxstyle="round,pad=0.02,rounding_size=0.06",
                                    facecolor="white", edgecolor="#94a3b8", lw=0.9))
        ax.add_patch(mpatches.Rectangle((x - w/2, y + h/2 - 0.25), w, 0.25,
                                        facecolor=hdr, edgecolor="none"))
        ax.text(x, y + h/2 - 0.125, title, ha="center", va="center",
                fontsize=7.3, fontweight="bold", color="white")
        ax.text(x - w/2 + 0.08, y - 0.10, fields, ha="left", va="center",
                fontsize=6.0, color="#334155", linespacing=1.35)

    def rel(x1, y1, x2, y2, lbl=""):
        ax.plot([x1, x2], [y1, y2], color="#64748b", lw=1.0, zorder=0)
        if lbl:
            mx, my = (x1 + x2) / 2, (y1 + y2) / 2
            ax.text(mx, my + 0.08, lbl, ha="center", va="center", fontsize=5.6,
                    color=TEAL_MID, fontweight="bold",
                    bbox=dict(boxstyle="round,pad=0.1", fc="#f8fafc", ec="none"))

    # Top row
    ent(1.4, 3.92, 1.95, 0.90, "Workspace", "_id, name, slug\nbranding, plan\nstatus, ownerId", hdr=TEAL_DARK)
    ent(5.0, 3.92, 2.05, 0.90, "User", "_id, email, role\naccountStatus\nworkspaceId, orgId", hdr="#0284c7")
    ent(8.5, 3.92, 1.95, 0.90, "Organization", "_id, name, type\nownerId, memberIds\nworkspaceId", hdr="#475569")

    # Middle row
    ent(1.4, 2.35, 1.95, 1.00, "ServiceRequest", "_id, projectId\nserviceType\nrequirements, status", hdr="#0f766e")
    ent(5.0, 2.35, 2.35, 1.15, "Project", "_id, projectCode\nownerId, workspaceId\nagreement{}, status\nreviewToken, deadline", hdr="#0369a1")
    ent(8.5, 2.35, 1.95, 1.00, "Assignment", "_id, projectId\nassignedTo, role\nassignedBy", hdr="#4f46e5")

    # Bottom row
    ent(1.3, 0.78, 1.85, 0.96, "Asset", "_id, projectId\nstorageKey, mime\nsize, category", hdr="#334155")
    ent(3.8, 0.78, 2.05, 0.96, "Deliverable", "_id, projectId, assetId\nversion, parentId\nreviewStatus, approved", hdr=TEAL_MID)
    ent(6.35, 0.78, 2.05, 0.96, "RevisionRequest", "_id, deliverableId\npin{x,y}, pinNumber\nassessment, cost", hdr="#d97706")
    ent(8.8, 0.78, 1.85, 0.96, "ChangeOrder", "_id, projectId\noriginal/additional\nrevisedPrice, status", hdr="#b45309")

    # Relationships
    rel(2.38, 3.92, 3.97, 3.92, "1:N isolates")
    rel(6.03, 3.92, 7.52, 3.92, "N:1 members")
    rel(5.0, 3.47, 5.0, 2.93, "1:N owns")
    rel(1.4, 3.47, 3.82, 2.75, "1:N")
    rel(2.38, 2.35, 3.82, 2.35, "N:1")
    rel(6.18, 2.35, 7.52, 2.35, "1:N")
    rel(3.82, 1.95, 1.8, 1.26, "1:N stores")
    rel(4.45, 1.77, 3.9, 1.26, "1:N produces")
    rel(5.55, 1.77, 6.2, 1.26, "1:N")
    rel(6.18, 1.95, 8.6, 1.26, "1:N proposes")
    rel(2.23, 0.78, 2.77, 0.78, "1:1")
    rel(4.83, 0.78, 5.32, 0.78, "1:N")
    rel(7.38, 0.78, 7.87, 0.78, "N:1")

    return _fig_to_image(fig, CONTENT_W)


# ---------------------------------------------------------------------------
# Custom Flowables & Document Template
# ---------------------------------------------------------------------------
class GoldRule(Flowable):
    def __init__(self, width=48, height=3.0, color=GOLD, full_width=False, bg_line=True):
        super().__init__()
        self.bar_width = width
        self.bar_height = height
        self.color = colors.HexColor(color)
        self.full_width = full_width
        self.bg_line = bg_line

    def wrap(self, availWidth, availHeight):
        self.width = availWidth
        self.height = self.bar_height + 4
        return self.width, self.height

    def draw(self):
        c = self.canv
        if self.bg_line:
            c.setStrokeColor(colors.HexColor(LIGHT_RULE))
            c.setLineWidth(0.7)
            c.line(0, 1.5, self.width, 1.5)
        c.setFillColor(self.color)
        c.rect(0, 0.2, self.bar_width if not self.full_width else self.width, self.bar_height, stroke=0, fill=1)


class ColorSwatch(Flowable):
    def __init__(self, hex_color, w=28, h=12):
        super().__init__()
        self.hex_color = hex_color
        self.width = w
        self.height = h

    def wrap(self, availWidth, availHeight):
        return self.width, self.height

    def draw(self):
        c = self.canv
        c.setFillColor(colors.HexColor(self.hex_color))
        c.setStrokeColor(colors.HexColor("#94a3b8"))
        c.setLineWidth(0.5)
        c.roundRect(0, 0, self.width, self.height, 2, stroke=1, fill=1)


class PRDDocTemplate(BaseDocTemplate):
    def __init__(self, filename, **kwargs):
        super().__init__(filename, **kwargs)
        self.page_counter = 0

        cover_frame = Frame(0, 0, PAGE_W, PAGE_H, leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0, id="cover")
        body_frame = Frame(MARGIN_L, MARGIN_B + 6 * mm, CONTENT_W, PAGE_H - MARGIN_T - MARGIN_B - 10 * mm,
                           leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0, id="body")

        self.addPageTemplates([
            PageTemplate(id="Cover", frames=[cover_frame], onPage=self.draw_cover_bg),
            PageTemplate(id="Body", frames=[body_frame], onPage=self.draw_body_chrome),
        ])

    def afterFlowable(self, flowable):
        if isinstance(flowable, Paragraph):
            style = flowable.style.name
            text = flowable.getPlainText()
            if style == "H1":
                key = f"h1_{abs(hash(text))}"
                self.canv.bookmarkPage(key)
                self.notify("TOCEntry", (0, text, self.page - 1, key))
            elif style == "H2":
                key = f"h2_{abs(hash(text))}"
                self.canv.bookmarkPage(key)
                self.notify("TOCEntry", (1, text, self.page - 1, key))

    def draw_cover_bg(self, canvas, doc):
        canvas.saveState()
        split_y = PAGE_H * 0.34  # White bottom ~34%, Dark teal top ~66%

        # White base
        canvas.setFillColor(colors.HexColor(WHITE))
        canvas.rect(0, 0, PAGE_W, PAGE_H, stroke=0, fill=1)

        # Dark teal upper block
        canvas.setFillColor(colors.HexColor(TEAL_DARK))
        canvas.rect(0, split_y, PAGE_W, PAGE_H - split_y, stroke=0, fill=1)

        # Decorative circular accents (clipped gently to top area + floating right circle)
        canvas.saveState()
        p = canvas.beginPath()
        p.rect(0, split_y, PAGE_W, PAGE_H - split_y)
        canvas.clipPath(p, stroke=0, fill=0)
        canvas.setFillColor(colors.HexColor(TEAL_MID))
        canvas.circle(PAGE_W * 0.90, PAGE_H * 0.88, 175, stroke=0, fill=1)
        canvas.restoreState()

        # Overlapping circle right-mid edge
        canvas.setFillColor(colors.HexColor(TEAL_ACCENT))
        canvas.circle(PAGE_W * 0.96, split_y + 18, 92, stroke=0, fill=1)

        # Top-left eyebrow label
        canvas.setFillColor(colors.HexColor("#a9d6d2"))
        canvas.setFont("Helvetica-Bold", 9.5)
        canvas.drawString(52, PAGE_H * 0.765, "PRODUCT REQUIREMENTS DOCUMENT")

        # Gold accent bar
        canvas.setFillColor(colors.HexColor(GOLD))
        canvas.rect(52, PAGE_H * 0.742, 62, 3.8, stroke=0, fill=1)

        # Main Title
        canvas.setFillColor(colors.HexColor(WHITE))
        canvas.setFont("Helvetica-Bold", 36)
        canvas.drawString(52, PAGE_H * 0.675, "Archvizon")
        canvas.drawString(52, PAGE_H * 0.620, "Platform")

        # Subtitle
        canvas.setFillColor(colors.HexColor("#d9ecea"))
        canvas.setFont("Helvetica", 12.2)
        canvas.drawString(52, PAGE_H * 0.562, "Architectural Visualization Client, Scope-Control, Pinned")
        canvas.drawString(52, PAGE_H * 0.538, "Feedback, Change Orders & Production-Management Platform")

        # Bottom white metadata grid
        meta = [
            ("FRONTEND PLATFORM", "Next.js 14 & React", 52, split_y - 82),
            ("BACKEND & DATABASE", "Express.js & MongoDB", 312, split_y - 82),
            ("STATUS", "Draft / Under Review", 52, split_y - 160),
            ("DATE", "19 December 2026", 312, split_y - 160),
        ]
        for label, val, mx, my in meta:
            canvas.setFillColor(colors.HexColor("#7b8794"))
            canvas.setFont("Helvetica-Bold", 8.0)
            canvas.drawString(mx, my + 24, label)
            canvas.setFillColor(colors.HexColor(INK))
            canvas.setFont("Helvetica-Bold", 13.0)
            canvas.drawString(mx, my + 4, val)
            canvas.setStrokeColor(colors.HexColor("#d9e2ec"))
            canvas.setLineWidth(1.0)
            canvas.line(mx, my - 10, mx + 215, my - 10)

        canvas.restoreState()

    def draw_body_chrome(self, canvas, doc):
        canvas.saveState()
        # Running header
        hy = PAGE_H - 13 * mm
        canvas.setFont("Helvetica-Bold", 8.0)
        canvas.setFillColor(colors.HexColor(TEAL_DARK))
        canvas.drawString(MARGIN_L, hy, "ARCHVIZON PLATFORM")

        canvas.setFont("Helvetica", 8.0)
        canvas.setFillColor(colors.HexColor(MUTED))
        canvas.drawRightString(PAGE_W - MARGIN_R, hy, "Product Requirements Document  |  Draft / Under Review")

        canvas.setStrokeColor(colors.HexColor(LIGHT_RULE))
        canvas.setLineWidth(0.6)
        canvas.line(MARGIN_L, hy - 3.2 * mm, PAGE_W - MARGIN_R, hy - 3.2 * mm)

        # Running footer
        fy = 11.5 * mm
        canvas.setStrokeColor(colors.HexColor(LIGHT_RULE))
        canvas.setLineWidth(0.6)
        canvas.line(MARGIN_L, fy + 4.5 * mm, PAGE_W - MARGIN_R, fy + 4.5 * mm)

        canvas.setFont("Helvetica", 8.0)
        canvas.setFillColor(colors.HexColor(MUTED))
        canvas.drawString(MARGIN_L, fy, "19 December 2026")

        canvas.setFont("Helvetica-Bold", 8.5)
        canvas.setFillColor(colors.HexColor(TEAL_DARK))
        canvas.drawRightString(PAGE_W - MARGIN_R, fy, str(doc.page - 1))

        canvas.restoreState()


# ---------------------------------------------------------------------------
# Style Definitions & Helper Builders
# ---------------------------------------------------------------------------
def build_styles():
    return {
        "CoverSpacer": ParagraphStyle("CoverSpacer", fontName="Helvetica", fontSize=1),
        "TOCTitle": ParagraphStyle("TOCTitle", fontName="Helvetica-Bold", fontSize=22,
                                   leading=26, textColor=colors.HexColor(TEAL_DARK), spaceAfter=4),
        "H1": ParagraphStyle("H1", fontName="Helvetica-Bold", fontSize=17.5, leading=22,
                             textColor=colors.HexColor(TEAL_DARK), spaceBefore=6, spaceAfter=4, keepWithNext=True),
        "H2": ParagraphStyle("H2", fontName="Helvetica-Bold", fontSize=12.0, leading=16,
                             textColor=colors.HexColor(TEAL_MID), spaceBefore=12, spaceAfter=4, keepWithNext=True),
        "H3": ParagraphStyle("H3", fontName="Helvetica-Bold", fontSize=9.8, leading=13.5,
                             textColor=colors.HexColor(TEAL_DARK), spaceBefore=8, spaceAfter=2, keepWithNext=True),
        "Body": ParagraphStyle("Body", fontName="Helvetica", fontSize=8.9, leading=13.2,
                               textColor=colors.HexColor(INK), spaceAfter=5, alignment=TA_LEFT),
        "Bullet": ParagraphStyle("Bullet", fontName="Helvetica", fontSize=8.8, leading=12.8,
                                 textColor=colors.HexColor(INK), leftIndent=14, firstLineIndent=-8, spaceAfter=2.6),
        "Caption": ParagraphStyle("Caption", fontName="Helvetica-Oblique", fontSize=7.8, leading=10.5,
                                  textColor=colors.HexColor(MUTED), alignment=TA_CENTER, spaceBefore=3, spaceAfter=8),
        "Callout": ParagraphStyle("Callout", fontName="Helvetica", fontSize=8.6, leading=12.6,
                                  textColor=colors.HexColor(TEAL_DARK)),
        "TblHdr": ParagraphStyle("TblHdr", fontName="Helvetica-Bold", fontSize=8.0, leading=10.5,
                                 textColor=colors.white),
        "TblCell": ParagraphStyle("TblCell", fontName="Helvetica", fontSize=7.9, leading=10.8,
                                  textColor=colors.HexColor(INK)),
        "TblCellBold": ParagraphStyle("TblCellBold", fontName="Helvetica-Bold", fontSize=7.9, leading=10.8,
                                      textColor=colors.HexColor(TEAL_DARK)),
        "Code": ParagraphStyle("Code", fontName="Courier", fontSize=7.3, leading=9.8,
                               textColor=colors.HexColor("#0f172a")),
    }


S = build_styles()


def h1(text):
    return [Paragraph(text, S["H1"]), GoldRule(width=54, height=2.8, color=GOLD, bg_line=True), Spacer(1, 6)]


def h2(text):
    return Paragraph(text, S["H2"])


def h3(text):
    return Paragraph(text, S["H3"])


def p(text):
    return Paragraph(text, S["Body"])


def bullets(items):
    return [Paragraph(f"<font color='{TEAL_ACCENT}'>●</font>&nbsp;&nbsp;{it}", S["Bullet"]) for it in items]


def callout(title, body, border_color=GOLD, bg=TEAL_SOFT):
    txt = f"<b>{title}:</b> {body}" if title else body
    t = Table([[Paragraph(txt, S["Callout"])]], colWidths=[CONTENT_W])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor(bg)),
        ("LINEBEFORE", (0, 0), (0, -1), 3.2, colors.HexColor(border_color)),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
    ]))
    return [Spacer(1, 3), t, Spacer(1, 6)]


def styled_table(headers, rows, col_widths=None, first_col_bold=True):
    data = [[Paragraph(h, S["TblHdr"]) for h in headers]]
    for r in rows:
        row_cells = []
        for idx, val in enumerate(r):
            if isinstance(val, Flowable):
                row_cells.append(val)
            else:
                st = S["TblCellBold"] if (first_col_bold and idx == 0) else S["TblCell"]
                row_cells.append(Paragraph(str(val), st))
        data.append(row_cells)

    if not col_widths:
        col_widths = [CONTENT_W / len(headers)] * len(headers)

    t = Table(data, colWidths=col_widths, repeatRows=1)
    style = [
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(TEAL_DARK)),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 5.2),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5.2),
        ("LEFTPADDING", (0, 0), (-1, -1), 6.5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6.5),
        ("GRID", (0, 0), (-1, -1), 0.45, colors.HexColor(TEAL_BORDER)),
    ]
    for ri in range(1, len(data)):
        if ri % 2 == 0:
            style.append(("BACKGROUND", (0, ri), (-1, ri), colors.HexColor(TEAL_SOFT)))
        else:
            style.append(("BACKGROUND", (0, ri), (-1, ri), colors.white))
    t.setStyle(TableStyle(style))
    return [Spacer(1, 3), t, Spacer(1, 7)]


# ---------------------------------------------------------------------------
# Full Document Content Builder
# ---------------------------------------------------------------------------
def build_story():
    story = []

    # ---- PAGE 1: COVER ----
    story.append(Spacer(1, 1))
    story.append(NextPageTemplate("Body"))
    story.append(PageBreak())

    # ---- PAGES 2-3: TABLE OF CONTENTS ----
    story.append(Paragraph("Contents", S["TOCTitle"]))
    story.append(GoldRule(width=54, height=2.8, color=GOLD, bg_line=True))
    story.append(Spacer(1, 8))

    toc = TableOfContents()
    toc.dotsMinLevel = 0
    toc.levelStyles = [
        ParagraphStyle("TOCL1", fontName="Helvetica-Bold", fontSize=9.6, leading=15,
                       textColor=colors.HexColor(TEAL_DARK), spaceBefore=6, spaceAfter=1),
        ParagraphStyle("TOCL2", fontName="Helvetica", fontSize=8.6, leading=12.8,
                       textColor=colors.HexColor(MUTED), leftIndent=14, spaceAfter=0.5),
    ]
    story.append(toc)
    story.append(PageBreak())

    # =====================================================================
    # SECTION 1 — INTRODUCTION AND PRODUCT DEFINITION
    # =====================================================================
    story += h1("1. Introduction and Product Definition")

    story.append(h2("1.1 Document Information"))
    story += styled_table(
        ["Field", "Detail"],
        [
            ["Document Title", "Product Requirements Document (PRD)"],
            ["Project Name", "Archvizon Platform"],
            ["Product Category", "Multi-Tenant B2B Architectural Visualization Operations & Client Review SaaS"],
            ["Core Services", "Architectural CGI Rendering, Manual Virtual Staging & Virtual Walkthroughs"],
            ["Frontend Platform", "Next.js 14 (App Router), React 18, JavaScript, Tailwind CSS"],
            ["Backend Platform", "Node.js, Express.js RESTful API (/api/v1)"],
            ["Database", "MongoDB with Mongoose 8 ODM"],
            ["Storage & Media", "Local Persistent Disk or S3-Compatible Object Storage (AWS S3 / Cloudflare R2) + sharp"],
            ["Target Market", "India & Global Real Estate Developers, Architectural Firms, Interior & 3D Studios"],
            ["Document Status", "Draft / Under Review"],
            ["Date", "19 December 2026"],
        ],
        col_widths=[CONTENT_W * 0.30, CONTENT_W * 0.70],
    )

    story.append(h2("1.2 Executive Summary"))
    story.append(p(
        "Archvizon is a multi-tenant B2B web platform built for <b>architectural visualization studios</b> and their "
        "commissioning clients — <b>real estate developers, architectural practices, interior design studios, and "
        "property marketing agencies</b>. It provides a single structured workspace through which teams submit "
        "architectural source materials, lock commercial agreements, assign 3D artists, review versioned visual "
        "deliverables, annotate renders with click-to-pin feedback, classify revision scope, propose priced change "
        "orders, record formal approvals, and stream authorized clean high-resolution final files."
    ))
    story.append(p(
        "The platform supports three primary service lines: <b>(1) Architectural CGI Rendering</b> (photorealistic "
        "interior, exterior, aerial, day/night still images), <b>(2) Manual Virtual Staging</b> (human-led furnishing "
        "preserving the original source photo for split-slider comparison), and <b>(3) Virtual Walkthroughs</b> "
        "(walkthrough videos, 360-degree panoramic tours, and validated hosted experiences)."
    ))
    story += callout(
        "Product Boundary",
        "Archvizon is <b>not</b> a custom photorealistic rendering engine or CAD/BIM authoring suite. Professional "
        "visualization artists create outputs in external tools (Blender, 3ds Max, D5 Render, Unreal Engine, Corona/V-Ray) "
        "and use Archvizon to run the commercial, review, revision-scope, approval, and delivery workflow around those outputs."
    )

    story.append(h3("The Four Operational Questions Archvizon Answers"))
    story += bullets([
        "<b>What did the studio promise?</b> Original project agreement: budget, currency, agreed deliverables summary, included revision rounds, extra camera-angle rate, major change policy, and scope rules.",
        "<b>What changes is the client asking for?</b> Versioned render uploads paired with click-to-pin (x, y) coordinates, location labels, sequential pin numbers, and descriptions.",
        "<b>Which requests are covered, and which require extra payment?</b> Studio classification into <b>INCLUDED</b>, <b>STUDIO_CORRECTION</b>, or <b>ADDITIONAL_WORK</b> bundled into priced Change Orders.",
        "<b>Has the client formally approved the final output?</b> Side-by-side / split-slider version comparisons (v1 vs v2+), immutable timestamped approvals, decision logs, and clean high-res downloads.",
    ])

    story.append(h2("1.3 Problem Statement"))
    story += bullets([
        "<b>Scope creep and unpaid extra work:</b> Studios agree to fixed-scope engagements (e.g., 5 exterior renders for INR 50,000 with 3 revision rounds), but clients mix minor lighting tweaks, studio texture fixes, and brand-new camera angles or facade redesigns into the same WhatsApp message.",
        "<b>Unlimited revision loops:</b> Without centralized round tracking tied to the original agreement, neither studio nor client can verify how many included rounds have been consumed.",
        "<b>Ambiguous visual feedback:</b> Vague messages like 'fix the balcony' or 'change the sofa fabric' lack spatial coordinates and version links, causing costly rework and missed deadlines.",
        "<b>Fragmented files and missing audit trails:</b> Final approvals, agreement updates, and deliverable versions (final_v2_new_FINAL.jpg) are scattered across WhatsApp, email, and expiring WeTransfer links.",
        "<b>Accidental exposure of internal drafts:</b> Unfinished artist renders and internal studio notes leak to clients when teams share raw cloud folders.",
        "<b>Client onboarding friction:</b> Busy developers, investors, and architects routinely refuse to register for new project management tools just to review a handful of renders.",
        "<b>Artists doing unapproved work:</b> Without visibility gating, visualization artists may accidentally spend hours modeling out-of-scope requests before the client approves the extra fee.",
    ])

    story.append(h2("1.4 Product Scope"))
    story.append(h3("1.4.1 In Scope — MVP"))
    story += bullets([
        "Responsive marketing landing page communicating the 4-question workflow and value proposition.",
        "Multi-tenant studio/firm registration, JWT login, HTTP-only cookies, profile management, email verification, and password reset.",
        "Role-scoped dashboards for <b>FIRM_OWNER</b>, <b>PROJECT_MANAGER</b>, <b>VISUALIZATION_ARTIST</b>, and <b>ADMIN</b>.",
        "Project intake wizard with embedded <b>Original Agreement</b> terms, locking, and formal client acceptance.",
        "Service request specifications for CGI Rendering, Manual Virtual Staging, and Virtual Walkthroughs.",
        "Private source asset uploads (CAD/PDF/3D/references) with extension, MIME, and configurable size validation.",
        "12-state backend-validated project lifecycle including clarification loops (AWAITING_INFORMATION).",
        "Team assignment, artist workload scoping, and organization member provisioning.",
        "Versioned deliverable uploads (v1, v2+ via parentDeliverableId), internal QA release gate, automated WebP thumbnails, and tiled preview watermarking.",
        "Zero-login <b>Private Client Review Portal (/review/[token])</b> with studio branding, commercial summary, pins, Change Orders, approvals, and downloads.",
        "Click-to-pin (x, y) annotations, 3-way scope assessment, automated round counting, and priced Change Order proposals with automatic deadline extensions.",
        "Interactive split-slider Before/After staging comparison, v1 vs v2 render comparison, walkthrough video player, and 360-degree panorama viewer.",
        "Internal vs client-visible comments, 30s-polled in-app notifications, optional SMTP transactional emails, and immutable ActivityLog audit trail.",
        "Production analytics (KPIs, status distribution, service demand, artist velocity, deadline risk alerts) and Admin user/RBAC directory.",
    ])

    story.append(h3("1.4.2 Future Scope"))
    story += bullets([
        "Payment gateway & invoicing integration (Razorpay for India / Stripe globally) with automated PDF invoices and milestone payment tracking.",
        "Real-time WebSocket updates (Socket.IO) for instant pin drops, comments, and live notifications without polling.",
        "Direct browser-to-S3/R2 presigned multipart uploads for multi-gigabyte BIM/3D scene archives and 4K/8K video files.",
        "Asynchronous background email queue with retry workers and dead-letter handling.",
        "Frame-accurate timeline drawing annotations for walkthrough video sequences.",
        "Validated browser-based interactive 3D (.glb/.gltf) viewer with camera bookmarks and lighting presets.",
        "Subscription billing & hard plan-tier enforcement (Workspace.plan limits for storage, projects, and seats).",
        "Self-serve multi-user client organization portals with granular reviewer roles.",
        "Dedicated native mobile companion app (iOS / Android) for on-site developers and architects.",
        "Accounting/CRM integrations (Zoho Books, Tally, QuickBooks) and WhatsApp Business notification alerts.",
    ])

    story.append(h2("1.5 Target Audience"))
    story.append(h3("1.5.1 Primary Audience"))
    story += bullets([
        "<b>Architectural Visualization Studios (India & Global):</b> Boutique to mid-size 3D CGI studios (typically 2–30 artists) delivering interior/exterior stills, staging, and walkthroughs on fixed-scope or milestone contracts.",
        "<b>Real Estate Developers:</b> Residential, commercial, and mixed-use developers commissioning marketing renders, brochure imagery, and launch walkthroughs.",
        "<b>Architectural & Interior Design Firms:</b> Principal architects and studio owners managing multiple visualization packages across active projects.",
    ])
    story.append(h3("1.5.2 Secondary Audience"))
    story += bullets([
        "Property marketing & branding agencies coordinating multi-channel real estate launch visuals.",
        "Freelance 3D visualization artists assigned to specific studio projects.",
        "External project stakeholders (investors, sales directors, consultants) reviewing deliverables via zero-login /review/[token] links.",
    ])

    story.append(PageBreak())

    # =====================================================================
    # SECTION 2 — MARKET RESEARCH AND USER REQUIREMENTS
    # =====================================================================
    story += h1("2. Market Research and User Requirements")
    story.append(p(
        "Architectural visualization teams currently choose between enterprise creative proofing platforms "
        "(built for general marketing or film post-production) and informal everyday tools (WhatsApp, Google Drive, "
        "email). Neither category natively links <b>visual pin annotations</b> to <b>contractual revision rounds</b> "
        "and <b>priced Change Orders</b>."
    ))

    story.append(h2("2.1 Global Competitor Analysis"))

    story.append(h3("2.1.1 Frame.io (Adobe)"))
    story.append(p("<b>Website:</b> https://frame.io/"))
    story.append(p("<b>Positioning:</b> Cloud-based creative review and approval platform focused on video post-production and Adobe Creative Cloud workflows."))
    story += bullets([
        "Frame-accurate video timeline comments and on-frame drawing annotations.",
        "High-resolution still image review with side-by-side version comparison.",
        "Direct Adobe Premiere Pro and After Effects timeline integrations.",
        "Free external share links for guest reviewers; enterprise forensic watermarking and DRM.",
        "<b>Observed Pricing:</b> Limited free/bundled tier; Pro ~<b>$15/user/month</b> (small team cap); Team ~<b>$25/user/month</b>; custom Enterprise pricing.",
    ])

    story.append(h3("2.1.2 MarkUp.io"))
    story.append(p("<b>Website:</b> https://www.markup.io/"))
    story.append(p("<b>Positioning:</b> Multi-format visual pinning and client feedback tool built around unlimited stakeholder access."))
    story += bullets([
        "Pin-point coordinate feedback on images, multi-page PDFs, live websites, and videos.",
        "Unlimited users and guest reviewers across paid plans — ideal for rotating client teams.",
        "Custom branding and vanity domains on higher tiers.",
        "<b>Observed Pricing:</b> Pro starts around <b>$79/month</b> (active project/MarkUp cap, 100–200 GB storage); Business around <b>$499/month</b>; custom Enterprise.",
    ])

    story.append(h3("2.1.3 Krock.io"))
    story.append(p("<b>Website:</b> https://krock.io/"))
    story.append(p("<b>Positioning:</b> Hybrid creative project management and media proofing tool for lean video and creative studios."))
    story += bullets([
        "Combines task/milestone/storyboard tracking with frame-accurate video, audio, image, and PDF review.",
        "Unlimited external reviewers on all plans; integrations with Adobe CC, DaVinci Resolve, Final Cut Pro, and Slack.",
        "<b>Observed Pricing:</b> Free plan ($0, 1 user, 2 GB, 2 projects); Pro around <b>$10/user/month</b> (2 TB storage, unlimited projects).",
    ])

    story.append(h3("2.1.4 Filestage & Ziflow"))
    story.append(p("<b>Websites:</b> https://filestage.io/  |  https://www.ziflow.com/"))
    story.append(p("<b>Positioning:</b> Structured online proofing and automated approval governance platforms for marketing teams and regulated enterprises."))
    story += bullets([
        "Multi-stage approval workflows, AI review checklists, version comparisons, and 1,200+ file formats (Ziflow).",
        "Unlimited reviewers across plans; deep compliance audit trails and Slack/Jira/Monday integrations.",
        "<b>Observed Pricing:</b> Filestage Basic starts around <b>$119/month</b> (Pro ~$349/month). Ziflow starts around <b>$199–$249/month</b> (Pro/Enterprise $329+/month).",
    ])

    story.append(h3("2.1.5 Competitive Feature Comparison Matrix"))
    story += styled_table(
        ["Capability", "Frame.io", "MarkUp.io", "Krock.io", "Ziflow", "Archvizon"],
        [
            ["Still Render Pinning", "Basic", "Excellent", "Good", "Good", "Excellent (x, y + pin#)"],
            ["Zero-Login Client Portal", "Yes", "Yes", "Yes", "Yes", "Yes (/review/[token])"],
            ["Before/After Staging Slider", "No", "No", "No", "No", "Yes (Built-in)"],
            ["Embedded Project Agreement", "No", "No", "No", "No", "Yes (Lockable + Diff)"],
            ["Scope Tagging (Included/Extra)", "No", "No", "No", "No", "Yes (3-Way Assess)"],
            ["Priced Change Orders", "No", "No", "No", "No", "Yes (+Deadline Auto)"],
            ["Artist Unapproved-Work Gate", "No", "No", "No", "No", "Yes (Backend Enforced)"],
            ["Watermarked Review Previews", "Enterprise", "No", "No", "Enterprise", "Yes (Built-in sharp)"],
            ["Pricing Model", "Per seat", "Flat/volume", "Per seat", "Tiered team", "Multi-tenant Studio"],
        ],
        col_widths=[CONTENT_W * 0.28, CONTENT_W * 0.13, CONTENT_W * 0.13, CONTENT_W * 0.12, CONTENT_W * 0.12, CONTENT_W * 0.22],
    )

    story.append(h2("2.2 Regional & Workflow Alternatives (India & Global)"))
    story += styled_table(
        ["Workflow Alternative", "Common Studio Usage", "Critical Operational Gap"],
        [
            ["WhatsApp & Phone Calls", "Sending compressed JPG previews and collecting voice/text feedback.", "Destroys image quality, loses pin coordinates & versions, zero billing/scope audit trail."],
            ["Google Drive / WeTransfer", "Sharing heavy CAD drawings, SketchUp/Blender files, and final renders.", "No click-to-pin review, no QA draft gate, no revision round counter, expiring transfer links."],
            ["Email + PDF Markups", "Formal quotes and consolidated client revision lists.", "Slow version sprawl (Final_v3_edited.pdf); impossible to tie individual edits to Change Orders."],
            ["Notion / Trello / Asana", "Internal task checklists and deadline tracking.", "Built for text cards — lacks watermarked render galleries, staging sliders, and client approval links."],
        ],
        col_widths=[CONTENT_W * 0.26, CONTENT_W * 0.34, CONTENT_W * 0.40],
    )

    story.append(h2("2.3 Competitor Observations and Product Actions"))
    story += styled_table(
        ["Market / Competitor Observation", "Archvizon Product Action"],
        [
            ["Generic proofing tools stop at comments and approvals without tracking commercial scope.", "Embed Original Agreement terms on every project, classify revisions into 3 scope buckets, and generate priced Change Orders."],
            ["Per-seat pricing penalizes studios with rotating external real estate stakeholders.", "Deliver zero-login, revocable, rotatable /review/[token] client review portals."],
            ["Sending clean high-res renders before approval risks premature unauthorized use.", "Serve automated WebP thumbnails and tiled watermarked previews; reserve clean originals for authorized downloads."],
            ["Artists lose billable hours working on unapproved out-of-scope client feedback.", "Hide ADDITIONAL_WORK revisions from VISUALIZATION_ARTIST views and block responses until Change Order is APPROVED."],
            ["Virtual staging & render revisions require clear visual proof of progress.", "Ship built-in split-slider Before/After staging comparisons and v1 vs v2 render compare modals."],
            ["Studios serve both domestic (INR) and international (USD/GBP/EUR) clients.", "Support project-level currency codes across agreements, commercial summaries, and Change Orders."],
        ],
        col_widths=[CONTENT_W * 0.48, CONTENT_W * 0.52],
    )

    story.append(PageBreak())

    # =====================================================================
    # SECTION 3 — PLATFORM STRUCTURE AND USER EXPERIENCE
    # =====================================================================
    story += h1("3. Platform Structure and User Experience")

    story.append(h2("3.1 For Firm Owner / Client"))
    story.append(h3("3.1.1 Main Navigation"))
    story += bullets([
        "Dashboard (FirmDashboard — Projects & KPIs)",
        "New Project Intake (/projects/new)",
        "Firm Workspace & Staff (OrganizationWorkspace)",
        "Notifications Bell (30s polling popover)",
        "Theme Toggle (Light / Dark Mode)",
        "Account Profile & Logout",
    ])

    story.append(h3("3.1.2 Complete Sitemap"))
    story += bullets([
        "<b>Public Pages:</b> Home ( / ), Sign In ( /login ), Create Workspace ( /register ), Reset Password ( /reset-password ).",
        "<b>Firm Dashboard ( /dashboard ):</b> Firm Projects tab (KPI tiles, search, status filter, cards) & Firm Workspace & Staff tab (org details, invite/manage members).",
        "<b>Project Intake ( /projects/new ):</b> Project brief, service requests (CGI, Staging, Walkthrough), and Original Agreement setup.",
        "<b>Project Workspace ( /projects/[id] ):</b> 8 tabs — Agreement & Brief, Renders & Deliverables, Revisions (Pinned), Change Orders, Feedback & Comments, Source Materials, Team, Activity Timeline.",
        "<b>External Review Portal ( /review/[token] ):</b> Shareable private link generated from any project.",
    ])

    story.append(h3("3.1.3 Navigation Structure"))
    story += styled_table(
        ["UI Element", "Behaviour"],
        [
            ["Archvizon Logo", "Navigates to /dashboard (authenticated) or / (public landing)"],
            ["New Project Button", "Opens /projects/new intake & agreement wizard"],
            ["Project Card", "Opens /projects/[id] workspace on default Agreement & Brief tab"],
            ["Notification Bell", "Opens popover listing unread/recent alerts; marks items read"],
            ["Theme Switcher", "Toggles Tailwind dark class persisted via ThemeContext"],
            ["Profile / Sign Out", "Opens account update dialog or clears JWT & HTTP-only cookie"],
        ],
        col_widths=[CONTENT_W * 0.30, CONTENT_W * 0.70],
    )

    story.append(make_client_sitemap_diagram())
    story.append(Paragraph("Figure 3.1 — Firm Owner / Client Workspace Sitemap", S["Caption"]))

    story.append(h2("3.2 For Visualization Artist"))
    story.append(h3("3.2.1 Main Navigation & Sitemap"))
    story += bullets([
        "<b>Artist Dashboard ( /dashboard ):</b> KPI summary (Assigned Projects, In Progress, Pending Revisions, Submitted for QA) and assigned project cards.",
        "<b>Project Workspace ( /projects/[id] ):</b> Read-only Brief & Scope Reference (Change Orders tab hidden), Source Materials (download permitted CAD/reference assets), Renders & Deliverables (upload v1/v2+ drafts), Revisions (eligible scope only), Feedback (internal + public comments), Team, and Activity Timeline.",
        "<b>Strict Restriction:</b> Artists never see unassigned projects, commercial Change Order pricing, or unapproved ADDITIONAL_WORK revisions.",
    ])

    story.append(h2("3.3 For Project Manager / Studio Lead"))
    story.append(h3("3.3.1 Main Navigation & Sitemap"))
    story += bullets([
        "<b>Production Pipeline Tab:</b> Studio KPIs, status/service filters, brief triage, clarification requests, and allowed 12-state transitions.",
        "<b>Production Analytics Tab:</b> Status distribution, service demand, artist turnaround velocity, and deadline risk alerts.",
        "<b>Organization Workspaces Tab:</b> Provision VISUALIZATION_ARTIST and PROJECT_MANAGER accounts, toggle roles, manage branding.",
        "<b>Full Project Workspace:</b> Access to all 8 tabs, internal QA draft release gate, revision scope assessment, Change Order creation, review link generation/rotation/revocation/emailing, team assignment, and project completion.",
    ])

    story.append(make_studio_portal_sitemap())
    story.append(Paragraph("Figure 3.2 — Studio PM & Visualization Artist Portal Sitemap", S["Caption"]))

    story.append(h2("3.4 For Administrator"))
    story.append(h3("3.4.1 Main Navigation & Sitemap"))
    story += bullets([
        "<b>Dashboard Overview:</b> Platform-wide KPIs, active workspaces, and pending escalations.",
        "<b>Users & RBAC:</b> Full user directory, search/filter, role elevation, account activation/suspension.",
        "<b>Projects Oversight:</b> Filter/inspect all authorized projects, override locked agreements, delete non-DRAFT projects.",
        "<b>Platform Health & Diagnostics:</b> Live feed from GET /api/v1/health (MongoDB, uptime, storage provider, SMTP config).",
    ])

    story.append(make_admin_nav_diagram())
    story.append(Paragraph("Figure 3.3 — Admin Panel Navigation Structure", S["Caption"]))

    story.append(h2("3.5 For External Client Reviewer (/review/[token])"))
    story.append(p(
        "A dedicated, studio-branded, zero-login web portal accessed strictly via a unique 48-character hex "
        "<b>reviewToken</b>. External stakeholders (developers, architects, investors) can inspect released renders, "
        "view the live commercial summary, compare versions, click-to-pin feedback, accept agreements, approve/reject "
        "Change Orders, approve final deliverables, and download clean high-res outputs — with zero registration friction."
    ))

    story.append(h2("3.6 Responsive Design Specification"))
    story += styled_table(
        ["Screen Class", "Viewport Width", "Layout Specification"],
        [
            ["Small Mobile", "320 px", "Single-column stacked cards, collapsible nav drawer, scrollable tab bar, zero horizontal overflow"],
            ["Mobile", "375 – 430 px", "Single/two-column KPI tiles, stacked intake forms, touch-friendly pin zoom & tap"],
            ["Tablet", "768 px", "Two-column project & deliverable grids, adaptable side-by-side preview modals"],
            ["Laptop", "1366 px", "Three-column card grids, full horizontal navbar, split image viewer + comments panel"],
            ["Desktop", "1920 px", "Centered max-w-7xl containers, expansive render inspection & split-slider compare modals"],
        ],
        col_widths=[CONTENT_W * 0.22, CONTENT_W * 0.22, CONTENT_W * 0.56],
    )

    story.append(h2("3.7 Color Palette & Design Tokens"))
    story.append(p("Actual Archvizon UI tokens defined in <b>frontend/tailwind.config.js</b> (Dark mode enabled via Tailwind <i>class</i> strategy) paired with the Inter and Space Grotesk typefaces:"))
    story += styled_table(
        ["Token Name", "Swatch", "Hex Value", "Intended UI Usage"],
        [
            ["accent.DEFAULT", ColorSwatch("#0284c7"), "#0284c7", "Primary CTAs, active tabs, brand highlights (Architectural Sky Blue)"],
            ["accent.hover", ColorSwatch("#0369a1"), "#0369a1", "Hover & focus-active state for primary actions"],
            ["accent.gold", ColorSwatch("#d97706"), "#d97706", "Pending reviews, Change Orders, scope alerts (Amber Gold)"],
            ["brand.50 / 100", ColorSwatch("#f8fafc"), "#f8fafc", "Light mode canvas & subtle card backgrounds"],
            ["brand.900 / 950", ColorSwatch("#0f172a"), "#0f172a", "Dark mode surfaces & primary canvas"],
            ["brand.200 / 800", ColorSwatch("#e2e8f0"), "#e2e8f0", "Neutral borders, dividers, input outlines"],
            ["Success (Emerald)", ColorSwatch("#059669"), "#059669", "Approved deliverables, completed projects, active review links"],
            ["Error (Rose)", ColorSwatch("#e11d48"), "#e11d48", "Validation errors, rejected Change Orders, overdue warnings"],
        ],
        col_widths=[CONTENT_W * 0.24, CONTENT_W * 0.12, CONTENT_W * 0.15, CONTENT_W * 0.49],
    )

    story.append(PageBreak())

    # =====================================================================
    # SECTION 4 — CLIENT / FIRM & REVIEW PORTAL FUNCTIONAL REQUIREMENTS
    # =====================================================================
    story += h1("4. Client / Firm & Review Portal Functional Requirements")

    story.append(h2("4.1 Homepage / Landing Specification"))
    story += callout("Objective", "Introduce Archvizon's scope-control and client-review platform and convert studios/firms into registered workspaces.", border_color=TEAL_ACCENT)
    story += styled_table(
        ["Section", "Requirements"],
        [
            ["Header / Navbar", "Archvizon logo, navigation links, Light/Dark theme toggle, Sign In & Create Workspace CTAs"],
            ["Hero Section", "Clear headline on eliminating uncontrolled revisions & unpaid extra work, concise value copy, primary CTA"],
            ["4-Question Workflow", "Visual walkthrough: Agreement → Pinned Feedback → Scope & Change Orders → Final Approval"],
            ["Core Service Lines", "Dedicated cards for Architectural CGI Rendering, Manual Virtual Staging & Virtual Walkthroughs"],
            ["Zero-Login Portal Preview", "Highlights the frictionless /review/[token] client review and approval experience"],
            ["Footer", "Platform summary, navigation links, copyright & legal/privacy placeholders"],
        ],
        col_widths=[CONTENT_W * 0.30, CONTENT_W * 0.70],
    )
    story.append(h3("4.1.1 Interaction Specification"))
    story += bullets([
        "Clicking <b>Create Workspace</b> navigates to /register.",
        "Clicking <b>Sign In</b> navigates to /login.",
        "Authenticated users visiting / are offered direct navigation back to /dashboard.",
    ])

    story.append(h2("4.2 Registration, Authentication & Workspace Isolation"))
    story += styled_table(
        ["Field", "Type", "Validation Rules"],
        [
            ["firmName", "Text", "Required; 2–150 characters; used to create Workspace & Organization"],
            ["organizationType", "Dropdown", "Optional; ARCHITECTURAL_FIRM, DEVELOPER, INTERIOR_STUDIO, MARKETING_AGENCY, OTHER"],
            ["name", "Text", "Required; 2–100 characters; primary account holder full name"],
            ["email", "Email", "Required; valid email format; lowercased & unique across users"],
            ["password", "Password", "Required; minimum 8 characters; hashed via bcryptjs before storage"],
            ["phone / city / country", "Text / Tel", "Optional contact & studio location metadata"],
            ["accountRole", "Enum", "Defaults to FIRM_OWNER on /register; backend validator accepts FIRM_OWNER or PROJECT_MANAGER"],
        ],
        col_widths=[CONTENT_W * 0.25, CONTENT_W * 0.17, CONTENT_W * 0.58],
    )
    story += bullets([
        "<b>Registration side effects:</b> Atomically creates Workspace, Organization, and User linked via workspaceId & organizationId; sets HTTP-only <i>archvizon_token</i> cookie (7d expiry) and returns JWT.",
        "<b>Client Invitations:</b> /register?clientInvite=&lt;token&gt; supports POST /api/v1/auth/accept-client-invite to grant invited client project access.",
        "<b>Account Protection:</b> Non-ACTIVE users and users in SUSPENDED workspaces receive 403 on login and every protected request.",
        "<b>Password Reset:</b> SHA-256 hashed 1-hour reset token; ambiguous response prevents account enumeration; raw token suppressed in production.",
    ])

    story.append(h2("4.3 Firm Owner Dashboard Specification"))
    story += bullets([
        "KPI cards displaying Total Projects, Active Production, Awaiting Review/Action, and Completed count.",
        "Real-time search by project name, auto-generated AV-* projectCode, or location, plus status dropdown filter.",
        "Clarification alert banners when a Project Manager requests missing brief details (AWAITING_INFORMATION).",
        "Quick links to /projects/new, active /review/[token] share links, and Firm Workspace & Staff management.",
    ])

    story.append(h2("4.4 Project Intake & Service Request Creation"))
    story.append(p("Every project brief supports one or more structured <b>ServiceRequest</b> records:"))
    story += styled_table(
        ["Service Type", "Captured Requirements"],
        [
            ["CGI_RENDERING", "Architectural drawings, reference images, supported 3D files, view types (interior/exterior/aerial/day/night), materials/finishes, lighting mood, camera angles, output resolution."],
            ["VIRTUAL_STAGING", "Source photograph, room type, preferred interior style, furniture requirements, color palette, style references. Original photo retained for Before/After comparison."],
            ["VIRTUAL_WALKTHROUGH", "Source scene/3D references, expected output format (WALKTHROUGH_VIDEO, 360° panorama tour, or hostedTourUrl), target duration/waypoints."],
        ],
        col_widths=[CONTENT_W * 0.28, CONTENT_W * 0.72],
    )
    story.append(p("Owners may save briefs as <b>DRAFT</b> (freely editable and deletable) before formally submitting (<b>SUBMITTED</b>) for studio triage."))

    story.append(h2("4.5 Original Project Agreement & Scope Rules"))
    story += styled_table(
        ["Agreement Field", "Type", "Description & Enforcement"],
        [
            ["budget", "Number", "Base agreed project price (used to compute revised total with Change Orders)"],
            ["currency", "String", "ISO currency code (e.g., INR, USD) inherited by Change Orders"],
            ["agreedDeliverablesSummary", "Text", "Plain-language scope promise (e.g., '5 exterior 4K CGI views')"],
            ["includedRevisionRounds", "Number", "Maximum included revision rounds before auto-flagging extra work"],
            ["extraCameraAnglePrice", "Number", "Agreed unit rate per additional camera angle"],
            ["majorChangePolicy", "Text", "Rules governing structural/design changes mid-production"],
            ["scopeRules", "String[]", "Bulleted inclusions & exclusions list"],
            ["lockedAt / lockedByName", "Date / String", "Formal lock blocking edits from non-ADMIN users (403)"],
            ["clientAccepted*", "Boolean / Date", "Timestamped client acceptance via workspace or /review/[token]"],
        ],
        col_widths=[CONTENT_W * 0.30, CONTENT_W * 0.17, CONTENT_W * 0.53],
    )
    story.append(p("Every update or lock persists before/after <b>diff</b> and <b>agreementDiff</b> snapshots in the immutable ActivityLog."))

    story.append(h2("4.6 File & Source Asset Management"))
    story += bullets([
        "Every file creates an <b>Asset</b> metadata record referencing projectId, workspaceId, optional serviceRequestId, uploadedBy, storageKey, originalName, mimeType, size, category, version, and visibility.",
        "File extension, MIME type, and file size validated before acceptance (configurable via MAX_UPLOAD_SIZE_MB, default 50 MB).",
        "Binaries are <b>never</b> stored inside MongoDB; private source files are <b>never</b> exposed via permanent public URLs.",
        "Non-admin users may only delete source assets while a project remains in DRAFT status.",
    ])

    story.append(h2("4.7 Deliverable Review, Pin-on-Image Feedback & Comparisons"))
    story += bullets([
        "<b>Released Gallery:</b> Clients and external reviewers only see deliverables where reviewStatus != PENDING_INTERNAL_REVIEW.",
        "<b>Click-to-Pin Feedback (PinnedRenderViewer):</b> Clicking any render captures percentage (x, y) coordinates, optional locationLabel, sequential pinNumber, and feedback text tied to that exact deliverable version.",
        "<b>Version Comparison (RenderVersionCompareModal):</b> Compare v1 vs v2+ within the same track (parentDeliverableId) via side-by-side layout or interactive drag split slider.",
        "<b>Staging Before/After (BeforeAfterComparison):</b> Compares staged deliverable against its linked originalAssetId photo.",
        "<b>Walkthrough & 360° Players:</b> Plays supported walkthrough videos, embeds approved hostedTourUrl links, and renders interactive 360° equirectangular panoramas. FormatLimitationsModal documents unsupported CAD/BIM formats transparently.",
    ])

    story.append(h2("4.8 Change Orders & Additional Work Proposals"))
    story.append(h3("4.8.1 Three-Way Revision Scope Assessment"))
    story += bullets([
        "<b>INCLUDED:</b> Covered inside the original agreement and remaining included revision rounds.",
        "<b>STUDIO_CORRECTION:</b> Internal mistake/glitch (e.g., UV artifact) fixed free of charge; does not consume a client round.",
        "<b>ADDITIONAL_WORK:</b> Out-of-scope addition requiring additionalCost, optional deadlineImpactDays, and assessmentReason. Automatically flagged (exceededIncludedRounds: true) when new versions surpass includedRevisionRounds.",
    ])

    story.append(h3("4.8.2 Change Order Form Specification"))
    story += styled_table(
        ["Field", "Type", "Validation / Derivation"],
        [
            ["title", "Text", "Required; descriptive proposal title"],
            ["reason", "Textarea", "Required; commercial justification"],
            ["revisionRequestIds", "ObjectId[]", "Links one or more ADDITIONAL_WORK revision pins"],
            ["currency", "String", "Derived server-side from Project.agreement.currency"],
            ["originalProjectPrice", "Number", "Derived server-side from Project.agreement.budget"],
            ["additionalAmount", "Number", "Required; numeric >= 0"],
            ["revisedProjectPrice", "Number", "Computed server-side: original + additional"],
            ["deadlineImpactDays", "Number", "Optional; >= 0 days added to Project.deadline on APPROVED"],
        ],
        col_widths=[CONTENT_W * 0.27, CONTENT_W * 0.17, CONTENT_W * 0.56],
    )

    story.append(h3("4.8.3 Exception & Edge-Case Scenarios"))
    story += bullets([
        "<b>Revoked / rotated review token:</b> Portal requests immediately return 403/404 with friendly expired-link screen.",
        "<b>Unapproved extra work hidden from artist:</b> Artists cannot view or call respondToRevision on ADDITIONAL_WORK items until linked ChangeOrder is APPROVED (403).",
        "<b>Automatic deadline extension:</b> Approving a ChangeOrder with deadlineImpactDays &gt; 0 automatically shifts Project.deadline and logs previousDeadline / newDeadline in ActivityLog.",
        "<b>Locked agreement edit attempt:</b> Non-admin edits return 403 Forbidden.",
        "<b>Duplicate/invalid CO decision:</b> Attempting to approve/reject an already finalized ChangeOrder returns 400/409.",
    ])

    story.append(h2("4.9 Deliverable Approval & Final Download Lifecycle"))
    story += bullets([
        "Approvals use <b>track-level latest-version checks</b> (getLatestDeliverablePerTrack grouped by parentDeliverableId || _id). Only the newest iteration in a track can be approved.",
        "Approval records approvedBy (or approvedByName for /review/[token]) and immutable approvedAt timestamp.",
        "Review previews stream watermarked WebP thumbnails (?variant=thumb); authorized final downloads stream unmodified clean high-resolution binaries via streamFileResponse.",
        "Marking a project <b>COMPLETED</b> is blocked on the backend while any required deliverable track remains unapproved.",
    ])

    story.append(h2("4.10 Notifications, Comments & Email Communication"))
    story += bullets([
        "<b>In-App Notifications:</b> Triggered on project submission, team assignment, status changes, clarification requests, new deliverables, revision pins/responses, Change Order proposals/decisions, and approvals. Polled every 30 seconds by NotificationBell.",
        "<b>Comments:</b> Project or deliverable-scoped threads supporting isInternal: true (studio-only notes strictly filtered from FIRM_OWNER and /review/[token]).",
        "<b>Transactional Email (Optional SMTP):</b> Verification email, password reset, review link delivery, Change Order created alert, and Change Order decision confirmation. Gracefully simulates when SMTP env vars are unset.",
    ])

    story.append(PageBreak())

    # =====================================================================
    # SECTION 5 — STUDIO OPERATIONS, ARTIST & ADMIN REQUIREMENTS
    # =====================================================================
    story += h1("5. Studio Operations, Artist & Admin Requirements")

    story.append(h2("5.1 Project Manager & Admin Dashboards"))
    story.append(p(
        "Operational dashboards aggregate live metrics across the studio's authorized workspace: total & active "
        "projects, pending client reviews, open Change Orders value, approved deliverables, overdue/risk alerts, "
        "service demand breakdown, artist turnaround velocity, and recent actions requiring attention."
    ))
    story.append(make_dashboard_wireframe())
    story.append(Paragraph("Figure 5.1 — Studio / Project Manager Dashboard Illustrative Layout", S["Caption"]))

    story.append(h2("5.2 Project Status Lifecycle & Transition Rules"))
    story.append(p("All status changes are validated server-side against the centralized <b>ALLOWED_TRANSITIONS</b> state machine in <i>backend/src/constants/projectStatuses.js</i>. Arbitrary frontend status updates are rejected."))
    story.append(make_lifecycle_diagram())
    story.append(Paragraph("Figure 5.2 — 12-State Project Lifecycle & Exception Loops", S["Caption"]))

    story += styled_table(
        ["Status", "Operational Meaning", "Authorized Trigger"],
        [
            ["DRAFT", "Project started by owner, not yet submitted", "FIRM_OWNER / PM / ADMIN"],
            ["SUBMITTED", "Brief submitted for studio intake review", "FIRM_OWNER / PM / ADMIN"],
            ["UNDER_REVIEW", "PM checking brief, agreement & source files", "PROJECT_MANAGER / ADMIN"],
            ["AWAITING_INFORMATION", "Client must supply clarification or missing files", "PROJECT_MANAGER / ADMIN"],
            ["ASSIGNED", "Production team/artist assigned to project", "PROJECT_MANAGER / ADMIN"],
            ["IN_PROGRESS", "External rendering/staging/walkthrough underway", "PROJECT_MANAGER / ADMIN"],
            ["INTERNAL_REVIEW", "Studio QA inspecting draft before client release", "PROJECT_MANAGER / ADMIN"],
            ["CLIENT_REVIEW", "Released deliverables awaiting client feedback", "PROJECT_MANAGER / ADMIN"],
            ["REVISION_REQUESTED", "Client submitted revision pins/feedback", "Client / Review Portal / PM"],
            ["APPROVED", "Required latest-track deliverables approved", "FIRM_OWNER / Review Portal / ADMIN"],
            ["COMPLETED", "All deliverables approved and delivered", "PM / FIRM_OWNER / ADMIN"],
            ["CANCELLED", "Project cancelled with audit trail entry", "Authorized User"],
        ],
        col_widths=[CONTENT_W * 0.25, CONTENT_W * 0.45, CONTENT_W * 0.30],
    )

    story.append(h2("5.3 Team Assignment & Production Management"))
    story += bullets([
        "PMs, Admins, and project owners (on their own projects) assign/remove VISUALIZATION_ARTIST and PROJECT_MANAGER users via Assignment records.",
        "Compound unique index (projectId, assignedTo, serviceRequestId) prevents duplicate assignments.",
        "Artist read/write queries strictly require an active Assignment record matching projectId and userId.",
    ])

    story.append(h2("5.4 Deliverable & Version Management"))
    story += styled_table(
        ["Field", "Type", "Mandatory", "Notes"],
        [
            ["title", "Text", "Yes", "Descriptive shot/view name (e.g., Living Room Dusk v2)"],
            ["deliverableType", "Dropdown", "Yes", "IMAGE_RENDER, STAGED_IMAGE, WALKTHROUGH_VIDEO, PANORAMA_360, HOSTED_TOUR"],
            ["file", "Binary Upload", "Yes*", "Validated extension/MIME/size (*unless hostedTourUrl)"],
            ["hostedTourUrl", "URL", "Conditional", "Required for external hosted tour deliverables"],
            ["parentDeliverableId", "ObjectId Ref", "Auto", "Links v2+ to track root; prior versions stay immutable"],
            ["originalAssetId", "ObjectId Ref", "Staging", "Enables Before/After slider comparison"],
            ["reviewStatus", "Dropdown", "Yes", "PENDING_INTERNAL_REVIEW (draft) or READY_FOR_OWNER"],
            ["notes", "Textarea", "No", "Artist delivery notes / render settings summary"],
        ],
        col_widths=[CONTENT_W * 0.23, CONTENT_W * 0.16, CONTENT_W * 0.13, CONTENT_W * 0.48],
    )

    story.append(h2("5.5 Organization, Workspace & Member Management"))
    story += bullets([
        "Each registered firm/studio receives an isolated <b>Workspace</b> (branding: brandName, logoUrl, primaryColor; plan; status) and <b>Organization</b>.",
        "Organization owners can provision team accounts directly, invite members by email, toggle roles (VISUALIZATION_ARTIST ↔ PROJECT_MANAGER), and remove members inside OrganizationWorkspace.",
    ])

    story.append(h2("5.6 Production Analytics & Commercial Reporting"))
    story += bullets([
        "Overview KPIs, pipeline status distribution chart, and service demand breakdown.",
        "Artist velocity metrics (active assignments, uploads completed, revisions resolved).",
        "Deadline risk alerts highlighting overdue or approaching due dates.",
        "Per-project <b>computeCommercialSummary</b> utility: calculates Original Budget, Approved Change Orders Total, Revised Total, and Included Revision Rounds Used vs. Remaining.",
    ])

    story.append(h2("5.7 Content, Service Catalog & Platform Settings"))
    story += bullets([
        "Dynamic studio branding rendered in the /review/[token] client portal header.",
        "Environment-driven upload limits (MAX_UPLOAD_SIZE_MB), storage driver (local vs s3), and CORS origins.",
        "Legacy/de-scoped modules (/scenes, /catalog, /staging, /render(s)) gated behind ENABLE_LEGACY_STUDIO flag (404 when disabled).",
    ])

    story.append(h2("5.8 Roles and Permissions Matrix (RBAC)"))
    story += styled_table(
        ["Capability", "FIRM_OWNER", "PM", "ARTIST", "ADMIN", "/review/[token]"],
        [
            ["Create Project & Agreement", "Own/Org", "Yes", "No (403)", "Yes", "No"],
            ["Edit Unlocked Agreement", "Own/Org", "Yes", "No (403)", "Yes", "No"],
            ["Edit Locked Agreement", "No (403)", "No (403)", "No (403)", "Yes", "No"],
            ["Submit DRAFT Brief", "Own", "Yes", "No (403)", "Yes", "No"],
            ["Manage Team Assignments", "Own/Org", "Yes", "No (403)", "Yes", "No"],
            ["Upload Deliverables / v2+", "No (403)", "No (403)", "Assigned", "Yes", "No"],
            ["Release QA Drafts", "No (403)", "Yes", "Assigned*", "Yes", "No"],
            ["View Internal Drafts", "No (403)", "Yes", "Assigned", "Yes", "No"],
            ["Submit Revision / Image Pin", "Own", "Yes", "No (403)", "Yes", "Active Token"],
            ["Assess Revision Scope", "No (403)", "Yes", "No (403)", "Yes", "No"],
            ["Create Change Order", "No (403)", "Yes", "No (403)", "Yes", "No"],
            ["View Change Orders", "Own/Org", "Yes", "Hidden", "Yes", "Active Token"],
            ["Approve/Reject Change Order", "Own/Org", "No (403)", "No (403)", "Yes", "Active Token"],
            ["Respond to Revision", "No (403)", "Yes", "Approved CO", "Yes", "No"],
            ["Approve Deliverable", "Own", "No (403)", "No (403)", "Yes", "Active Token"],
            ["Complete Project", "Own/Org", "Yes", "No (403)", "Yes", "No"],
            ["Global User Roles / Status", "No (403)", "No (403)", "No (403)", "Yes", "No"],
        ],
        col_widths=[CONTENT_W * 0.30, CONTENT_W * 0.14, CONTENT_W * 0.12, CONTENT_W * 0.14, CONTENT_W * 0.13, CONTENT_W * 0.17],
    )
    story.append(Paragraph("<i>*Backend allows assigned artist in MANAGE check; UI restricts release controls to PROJECT_MANAGER and ADMIN.</i>", S["Body"]))

    story.append(PageBreak())

    # =====================================================================
    # SECTION 6 — TECHNICAL ARCHITECTURE AND SYSTEM DESIGN
    # =====================================================================
    story += h1("6. Technical Architecture and System Design")

    story.append(h2("6.1 Technology Stack"))
    story += styled_table(
        ["Layer", "Technology / Library"],
        [
            ["Frontend Framework", "Next.js 14.2.24 (App Router), React 18.3.1, JavaScript"],
            ["Styling & Icons", "Tailwind CSS 3.4.17 (darkMode: class), lucide-react"],
            ["Backend Runtime & API", "Node.js, Express.js — Versioned REST API (/api/v1)"],
            ["Database & ODM", "MongoDB with Mongoose 8 ODM"],
            ["Authentication & Hashing", "jsonwebtoken (JWT, HTTP-only cookie + Bearer header), bcryptjs"],
            ["Request Validation", "express-validator with centralized error formatter"],
            ["File Storage", "Local disk (backend/uploads) or S3-compatible (@aws-sdk/client-s3 — AWS S3 / Cloudflare R2)"],
            ["Image Processing", "sharp (WebP thumbnails & tiled SVG preview watermarking)"],
            ["Email Delivery", "nodemailer (optional SMTP transactional email service)"],
            ["Hosting Blueprints", "Vercel (frontend/vercel.json) + Render (render.yaml) + MongoDB Atlas"],
            ["Local Dev Infrastructure", "Docker Compose (MongoDB on 27017 + Mongo Express on 8081)"],
        ],
        col_widths=[CONTENT_W * 0.30, CONTENT_W * 0.70],
    )

    story.append(h2("6.2 System Architecture Diagram"))
    story.append(make_system_architecture_diagram())
    story.append(Paragraph("Figure 6.1 — Archvizon Decoupled Two-Tier System Architecture", S["Caption"]))

    story.append(h2("6.3 Frontend & Backend Application Structure"))
    story.append(h3("6.3.1 Frontend Layer Responsibilities (frontend/src/)"))
    story += styled_table(
        ["Directory / Layer", "Responsibility"],
        [
            ["app/", "Next.js App Router pages (/, /login, /register, /dashboard, /projects/new, /projects/[id], /review/[token])"],
            ["components/", "Feature-organized reusable UI (dashboard, projects, deliverables, revisions, changeOrders, walkthrough, organization, analytics, review, common)"],
            ["contexts/", "AuthContext (JWT hydration via /auth/me) & ThemeContext (Light/Dark persistence)"],
            ["services/", "Fetch wrapper (api.js) & typed domain clients (auth, project, deliverable, revision, changeOrder, reviewPortal, etc.)"],
            ["utils/", "Shared helpers such as assetUrl.js for authenticated preview & download URLs"],
        ],
        col_widths=[CONTENT_W * 0.25, CONTENT_W * 0.75],
    )

    story.append(h3("6.3.2 Backend Layer Responsibilities (backend/src/)"))
    story += styled_table(
        ["Directory / Layer", "Responsibility"],
        [
            ["routes/", "Endpoint declarations & middleware pipeline wiring (rate limit → auth → RBAC → validate → controller)"],
            ["controllers/", "Read validated req data, invoke service layer, return standardized { success, message, data } envelopes"],
            ["services/", "Business logic, 12-state transitions, workspace isolation, storage & email orchestration"],
            ["models/", "Mongoose schemas, validation constraints, and compound indexes"],
            ["middleware/", "auth.js, rbac.js, rateLimiter.js, upload.js, validate.js, errorHandler.js"],
            ["validators/", "express-validator input rule sets per endpoint group"],
            ["constants/ & utils/", "ROLES, ALLOWED_TRANSITIONS, workspaceAccess, commercialSummary, revisionHelpers, streamResponse, token"],
        ],
        col_widths=[CONTENT_W * 0.25, CONTENT_W * 0.75],
    )

    story.append(h2("6.4 API Integration & Endpoint Specification"))
    story += styled_table(
        ["Route Group", "Base Path", "Key Operations"],
        [
            ["Health", "/api/v1/health", "MongoDB status, uptime, storage driver, SMTP readiness (503 if DB down)"],
            ["Auth", "/api/v1/auth", "POST register-firm, login, logout, forgot/reset-password, accept-client-invite; GET me; PATCH profile"],
            ["Users", "/api/v1/users", "GET directory/detail; PATCH /:id/role & /:id/status (ADMIN)"],
            ["Organizations", "/api/v1/organizations", "Org profile, invite/provision team members, role toggle, remove member"],
            ["Projects", "/api/v1/projects", "CRUD, submit, duplicate, status transition, clarification, agreement/lock, review-link, complete"],
            ["Assets", "/api/v1/assets", "Authenticated download stream & DRAFT-guarded delete"],
            ["Deliverables", "/api/v1/deliverables", "Upload v1/v2+, QA release, preview (?variant=thumb), clean download, approve"],
            ["Revisions", "/api/v1/revisions", "Submit pin feedback, PM assess (3-way scope), artist response"],
            ["Change Orders", "/api/v1/change-orders", "Create priced proposal, list, client approve/reject"],
            ["Review Portal", "/api/v1/review/:token", "Zero-login read, preview, original compare, pin submit, accept agreement, CO decision, approve"],
            ["Comments", "/api/v1/comments", "Public & internal (isInternal) project/deliverable threads"],
            ["Notifications", "/api/v1/notifications", "List recipient alerts & mark read"],
            ["Analytics", "/api/v1/analytics", "Pipeline KPIs, status distribution, service demand, artist velocity, deadline risks"],
            ["Events / Payments", "/api/v1/events, /payments", "Activity events & payment expansion endpoints"],
            ["Legacy (Gated)", "/scenes, /catalog, /staging, /render(s)", "Returns 404 unless ENABLE_LEGACY_STUDIO=true"],
        ],
        col_widths=[CONTENT_W * 0.20, CONTENT_W * 0.27, CONTENT_W * 0.53],
    )

    story.append(h2("6.5 Data Ownership and Database Design"))
    story.append(make_er_diagram())
    story.append(Paragraph("Figure 6.2 — Core MongoDB / Mongoose Entity-Relationship Diagram", S["Caption"]))

    story += styled_table(
        ["Collection", "Primary Owner / Purpose & Key Indexes"],
        [
            ["workspaces", "Multi-tenant boundary, branding, plan, status (unique slug; ownerId/status indexed)"],
            ["users", "Accounts, bcrypt hash (select:false), role, workspaceId (unique lowercase email)"],
            ["organizations", "Firm/studio details, ownerId, memberIds[] (workspaceId indexed)"],
            ["projects", "Brief, embedded agreement{}, 12-state status, reviewToken (unique projectCode & sparse reviewToken)"],
            ["servicerequests", "CGI / Staging / Walkthrough specifications (projectId indexed)"],
            ["assets", "Private file metadata & storageKey — no binary blobs in DB (projectId, workspaceId indexed)"],
            ["assignments", "Team allocations (unique compound index: projectId + assignedTo + serviceRequestId)"],
            ["deliverables", "Versioned outputs, parentDeliverableId, reviewStatus, approval audit fields"],
            ["revisionrequests", "Pin (x, y) coordinates, pinNumber, assessment, cost & deadline impact"],
            ["changeorders", "Priced extra-work proposals, original/additional/revised totals, decision audit"],
            ["comments", "Project/deliverable discussions with isInternal visibility flag"],
            ["notifications", "Recipient-scoped alerts & readAt timestamps"],
            ["activitylogs", "Immutable audit trail with actorId, action, diff & agreementDiff"],
            ["clientinvites / emailoutboxes / ratelimits", "Supporting collections for invites, email dispatch tracking & rate limiting"],
        ],
        col_widths=[CONTENT_W * 0.30, CONTENT_W * 0.70],
    )

    story.append(h2("6.6 File Storage & Media Processing Integration"))
    story += bullets([
        "<b>Local Mode (STORAGE_PROVIDER=local):</b> Writes under UPLOAD_DIR (backend/uploads/projects/&lt;projectId&gt;/...). Suitable for dev or single-instance deployments with persistent volumes.",
        "<b>S3 / Cloudflare R2 Mode (STORAGE_PROVIDER=s3):</b> PutObjectCommand uploads, GetObjectCommand streaming reads, DeleteObjectCommand cleanup. Temp disk files removed immediately after upload.",
        "<b>sharp Processing Pipeline:</b> Generates lightweight WebP thumbnails (?variant=thumb) and tiled SVG watermark overlays on preview streams while leaving original high-resolution binaries untouched for authorized downloads.",
    ])

    story.append(h2("6.7 Authentication, Token & Review-Link Security Flow"))
    story += bullets([
        "<b>Layer 1 — Authenticate Middleware:</b> Extracts JWT from Authorization Bearer header, HTTP-only cookie, or ?token= query param (media tags). Rejects non-ACTIVE users and SUSPENDED workspaces (403).",
        "<b>Layer 2 — RBAC Middleware:</b> Enforces allowed roles per route via authorize(...) and authorizeFirmLeadership.",
        "<b>Layer 3 — Service-Layer Tenant & Ownership Checks:</b> assertWorkspaceAccess validates user.workspaceId === resource.workspaceId; relationship checks confirm ownerId, organizationId, or Assignment membership.",
        "<b>Token-Scoped Review Flow:</b> 48-char random hex reviewToken grants narrow access to released deliverables, pins, Change Orders, public comments, and sanitized history — excluding drafts, internal notes, team lists, and CAD assets.",
    ])

    story.append(h2("6.8 Notification & Transactional Email Integration"))
    story += bullets([
        "Optional SMTP via <b>nodemailer</b> triggered when SMTP_HOST, SMTP_USER, and SMTP_PASS are configured.",
        "Supported templates: Email verification, password reset (token hidden in prod), review link delivery, Change Order created alert, and Change Order decision confirmation.",
        "Degrades safely to simulated log responses ({ sent: false, simulated: true }) when SMTP is unconfigured.",
    ])

    story.append(PageBreak())

    # =====================================================================
    # SECTION 7 — NON-FUNCTIONAL REQUIREMENTS
    # =====================================================================
    story += h1("7. Non-Functional Requirements")

    story.append(h2("7.1 Performance Requirements"))
    story += styled_table(
        ["Metric", "Target Specification"],
        [
            ["Largest Contentful Paint (LCP)", "≤ 2.5 seconds on standard broadband / 4G"],
            ["Interaction to Next Paint (INP)", "≤ 200 milliseconds"],
            ["Cumulative Layout Shift (CLS)", "≤ 0.1"],
            ["Gallery Image Loading", "Automated WebP thumbnails (?variant=thumb) with lazy loading"],
            ["Large File Streaming", "Node stream piping via streamFileResponse (no full-file RAM buffering)"],
            ["List & Dashboard APIs", "Paginated queries; never embed binary files in JSON payloads"],
            ["Responsive Integrity", "Zero horizontal overflow across 320 px – 1920 px viewports"],
            ["Error Resilience", "Graceful loading skeletons, empty states, and user-friendly error banners"],
        ],
        col_widths=[CONTENT_W * 0.36, CONTENT_W * 0.64],
    )

    story.append(h2("7.2 Security Requirements"))
    story += bullets([
        "HTTPS enforced in production across Vercel frontend and Render backend.",
        "Password hashing via bcryptjs; passwordHash excluded from queries by default (select: false).",
        "Three-layer authorization enforced strictly on the Express backend — never rely on frontend UI hiding.",
        "Input sanitization & MongoDB ObjectId validation on all params, queries, and bodies.",
        "Helmet security headers (crossOriginResourcePolicy: cross-origin for previews) & strict CORS origin allowlist (CLIENT_URL).",
        "Sliding-window rate limiting on auth (authLimiter: 60 req/15m) and public review routes (reviewLimiter: 200 req/15m).",
        "Server-side identity derivation for uploadedBy, approvedBy, assessedBy, createdBy, and authorId.",
        "Zero stack traces, secrets, or tokens exposed in production error responses or application logs.",
    ])

    story.append(h2("7.3 Accessibility Requirements"))
    story += bullets([
        "Accessible color contrast ratios across both Light and Dark themes.",
        "Keyboard navigation support and visible focus rings on buttons, tabs, modals, and form inputs.",
        "Explicit HTML labels and ARIA attributes on icon-only controls (e.g., show/hide password, pin actions).",
        "Meaningful alt text on rendered deliverables and thumbnails.",
        "Clear inline validation messages and adequate touch-target sizes on mobile devices.",
    ])

    story.append(h2("7.4 SEO Requirements"))
    story += bullets([
        "Semantic HTML titles, meta descriptions, and Open Graph tags on public pages (/, /login, /register).",
        "Clean canonical URLs and proper heading hierarchy.",
        "robots.txt disallowing authenticated dashboards (/dashboard, /projects/*) and private /review/* URLs.",
        "noindex headers/meta tags applied to token-gated client review portals to prevent accidental indexing.",
    ])

    story.append(h2("7.5 Legal, Privacy & Intellectual Property Requirements"))
    story += bullets([
        "Strict IP confidentiality: client architectural CAD drawings and unreleased renders are tenant-isolated and private by default.",
        "Immutable decision & agreement audit trail (ActivityLog) preserving who accepted, locked, changed, or approved every item and when.",
        "Compliance readiness for Privacy Policy, Terms of Service, NDA clauses, and data protection standards (India DPDP Act / GDPR where applicable).",
        "All credentials stored strictly via environment variables or hosting secrets managers — never committed to version control.",
    ])

    story.append(PageBreak())

    # =====================================================================
    # SECTION 8 — QA, TESTING AND DEPLOYMENT
    # =====================================================================
    story += h1("8. QA, Testing and Deployment")

    story.append(h2("8.1 Testing Strategy"))
    story += styled_table(
        ["Testing Layer", "Purpose & Scope"],
        [
            ["Unit Testing", "Isolated services, 12-state transitions, commercialSummary calculations & helpers"],
            ["Integration Testing", "Express REST routes, auth/RBAC middleware, validators & Mongoose queries"],
            ["Functional Testing", "End-to-end project lifecycle, pin reviews, Change Orders & approvals"],
            ["Security & Tenant Testing", "Cross-workspace 403 blocking, role restrictions & draft/internal-comment filtering"],
            ["Upload & Media Testing", "Extension/MIME/size limits, WebP thumbnail generation, watermarking & streaming"],
            ["UI & Responsive Testing", "Light/Dark themes & layout checks across 320 px, 375–430 px, 768 px, 1366 px, 1920 px"],
            ["UAT", "Real-world workflow verification with studio leads and commissioning clients"],
        ],
        col_widths=[CONTENT_W * 0.28, CONTENT_W * 0.72],
    )

    story.append(h2("8.2 Test Case Specifications"))

    test_cases = [
        ("TC-AUTH-001", "Firm Owner Registration & Workspace Isolation", "Email is not yet registered in MongoDB.",
         ["1. Navigate to /register.", "2. Enter firm name, studio type, full name, email, and password (≥ 8 chars).", "3. Submit registration form.", "4. Inspect /dashboard and user record."],
         "Creates isolated Workspace, Organization, and User with role='FIRM_OWNER'; sets HTTP-only cookie and loads FirmDashboard."),
        ("TC-PROJ-001", "Draft Project Creation & Agreement Locking", "Authenticated FIRM_OWNER or PROJECT_MANAGER.",
         ["1. Open /projects/new and complete brief + agreement fields.", "2. Save as DRAFT and verify edit/delete works.", "3. Submit project (SUBMITTED) and lock agreement.", "4. Attempt to edit locked agreement as non-ADMIN."],
         "Status moves DRAFT → SUBMITTED; locked agreement records lockedAt/lockedByName + diff in ActivityLog; non-ADMIN edit returns 403."),
        ("TC-DLV-001", "Internal QA Draft Gate & Watermarked Preview", "Artist assigned to active project.",
         ["1. Artist uploads v1 render as PENDING_INTERNAL_REVIEW.", "2. Verify FIRM_OWNER and /review/[token] cannot see v1.", "3. PM releases v1 to READY_FOR_OWNER.", "4. Client views preview and downloads final file."],
         "Draft remains hidden until PM release; preview streams watermarked WebP thumbnail; download streams clean high-res original."),
        ("TC-REV-001", "Zero-Login Review Portal & Click-to-Pin Feedback", "Project has released deliverable & active reviewToken.",
         ["1. Open /review/[token] in incognito browser (no login).", "2. Click a specific area on the render image.", "3. Enter feedback description and submit pin.", "4. Open studio workspace Revisions tab."],
         "Pin stores percentage (x, y) coordinates and sequential pinNumber; appears live in Revisions tab and ActivityLog."),
        ("TC-CO-001", "Additional Work Change Order & Deadline Extension", "Revision pin exists on a released deliverable.",
         ["1. PM classifies revision as ADDITIONAL_WORK (+cost, +3 days).", "2. Confirm assigned artist cannot view the revision.", "3. PM creates Change Order bundling the revision.", "4. Client approves Change Order via /review/[token]."],
         "Revised total updates (Original + Extra); Project.deadline auto-extends by 3 days; ActivityLog records before/after dates; artist view unlocks."),
        ("TC-APP-001", "Track-Level Approval & Project Completion Guard", "Deliverable track has v1 and released v2.",
         ["1. Attempt to mark project COMPLETED before approving v2.", "2. Approve latest track version (v2).", "3. Call POST /api/v1/projects/:id/complete."],
         "Completion blocked while v2 is unapproved; approving v2 records actor & timestamp; project transitions cleanly to COMPLETED."),
        ("TC-SEC-001", "Cross-Workspace Tenant Isolation", "Two separate Workspaces (A and B) with active projects.",
         ["1. Authenticate as user in Workspace A.", "2. Attempt GET/PATCH/DELETE on Workspace B project ID.", "3. Attempt to view internal comment as FIRM_OWNER."],
         "Express returns 403 Forbidden on cross-workspace access; isInternal: true comments are stripped from client responses."),
    ]
    for tc_id, feat, pre, steps, exp in test_cases:
        story.append(KeepTogether([
            h3(f"Test Case ID: {tc_id} — {feat}"),
            styled_table(
                ["Attribute", "Detail"],
                [
                    ["Precondition", pre],
                    ["Steps", "<br/>".join(steps)],
                    ["Expected Result", exp],
                ],
                col_widths=[CONTENT_W * 0.24, CONTENT_W * 0.76],
            )[1],
            Spacer(1, 5),
        ]))

    story.append(h2("8.3 User Acceptance Testing (UAT) Checklist"))
    story += styled_table(
        ["Requirement", "Expected Result", "Status"],
        [
            ["Firm Registration & Login", "New signup creates FIRM_OWNER inside an isolated workspace", "Pending"],
            ["Project Intake & Agreement", "Brief saves as DRAFT, submits cleanly & locks agreement", "Pending"],
            ["Source Asset Upload", "CAD/PDF/image validates extension, MIME & max size; streams securely", "Pending"],
            ["Deliverable Upload & QA Gate", "Drafts stay hidden until PM releases to READY_FOR_OWNER", "Pending"],
            ["Private Review Portal", "/review/[token] loads without login & respects revoke/rotate", "Pending"],
            ["Pin-on-Image Feedback", "Click-to-pin saves accurate (x, y) coords on desktop & mobile", "Pending"],
            ["Change Orders & Deadlines", "Approval updates revised total, extends deadline & unlocks artist", "Pending"],
            ["Before/After & Version Compare", "Split sliders work smoothly for staging & v1 vs v2 renders", "Pending"],
            ["RBAC & Tenant Security", "No cross-workspace leakage, hidden drafts or unauthorized edits", "Pending"],
            ["Approval & Clean Download", "Latest track version approves & streams full-res clean original", "Pending"],
        ],
        col_widths=[CONTENT_W * 0.28, CONTENT_W * 0.56, CONTENT_W * 0.16],
    )

    story.append(h2("8.4 Deployment Architecture & Key Environment Variables"))
    story += styled_table(
        ["Component", "Platform", "Critical Environment Variables"],
        [
            ["Frontend", "Vercel (frontend/vercel.json)", "NEXT_PUBLIC_API_URL, NEXT_PUBLIC_MAX_UPLOAD_SIZE_MB"],
            ["Backend API", "Render (render.yaml)", "NODE_ENV=production, PORT, MONGODB_URI, JWT_SECRET, JWT_EXPIRES_IN, CLIENT_URL"],
            ["Storage", "AWS S3 / Cloudflare R2", "STORAGE_PROVIDER=s3, S3_BUCKET, S3_REGION, S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY"],
            ["Email (Optional)", "SMTP Provider", "SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM"],
            ["Database", "MongoDB Atlas", "Replica set URI with automated backups & network allowlist"],
            ["Local Dev", "Docker Compose", "MongoDB (27017) + Mongo Express GUI (8081)"],
        ],
        col_widths=[CONTENT_W * 0.20, CONTENT_W * 0.26, CONTENT_W * 0.54],
    )

    story.append(PageBreak())

    # =====================================================================
    # SECTION 9 — PROJECT PLANNING AND APPENDIX
    # =====================================================================
    story += h1("9. Project Planning and Appendix")

    story.append(h2("9.1 Project Roadmap"))
    roadmap = [
        ("9.1.1 Phase 1 — Scope Lock & Product Alignment", [
            "<b>Finalize Registration & Role Model:</b> Confirm default public signup role (FIRM_OWNER) vs optional Studio (PROJECT_MANAGER) selector and dashboard mapping.",
            "<b>Lock File Policies & Service Specs:</b> Confirm accepted CAD/3D/image/video formats, max upload sizes per tier, and retention policies.",
            "<b>Prepare Brand & Legal Pages:</b> Finalize brand tokens, Privacy Policy, Terms of Service, IP/NDA clauses, and client review portal disclaimers.",
        ]),
        ("9.1.2 Phase 2 — Backend Infrastructure, Storage & Multi-Tenancy", [
            "<b>Core Express API & MongoDB:</b> Implement modular routes/controllers/services, Mongoose schemas, compound indexes, 12-state lifecycle, and assertWorkspaceAccess.",
            "<b>Security & Auth Layer:</b> Configure JWT (cookie + Bearer), bcryptjs, RBAC middleware, rate limiters, helmet, CORS, and express-validator rules.",
            "<b>Object Storage & Media Pipeline:</b> Configure S3/R2 driver (storageService.js), sharp WebP thumbnails + tiled watermark overlays, and optional nodemailer SMTP.",
        ]),
        ("9.1.3 Phase 3 — Frontend Architecture & Role Dashboards", [
            "<b>Next.js App Router Shell:</b> Implement Tailwind light/dark design tokens, AuthContext, ThemeContext, and centralized services/ API layer.",
            "<b>Responsive Role Dashboards:</b> Deliver FirmDashboard, ManagerDashboard, ArtistDashboard, and AdminDashboard across 320 px – 1920 px viewports.",
        ]),
        ("9.1.4 Phase 4 — Core Visualization Review & Commercial Workflows", [
            "<b>Intake, Agreements & Deliverables:</b> Build /projects/new, Original Agreement locking with diff history, source asset uploads, team assignments, and QA draft gate.",
            "<b>Review Portal & Scope Control:</b> Ship /review/[token], click-to-pin viewer, Before/After & v1 vs v2 sliders, walkthrough/360° players, Change Orders, approvals, and analytics.",
        ]),
        ("9.1.5 Phase 5 — QA, Performance Tuning & Production Launch", [
            "<b>Automated & Edge-Case Testing:</b> Run unit, integration, RBAC, tenant-isolation, and media-streaming test suites covering all TC-* scenarios.",
            "<b>Performance & Security Audit:</b> Verify LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.1, robots.txt / noindex on private review portals, and live HTTPS headers.",
            "<b>Cloud Launch & Monitoring:</b> Deploy backend (Render), DB (MongoDB Atlas), storage (S3/R2), and frontend (Vercel); execute UAT checklist and monitor /api/v1/health.",
        ]),
    ]
    for title, items in roadmap:
        story.append(h3(title))
        story += bullets(items)

    story.append(h2("9.2 Risk Management"))
    story += styled_table(
        ["Risk", "Potential Impact", "Mitigation Strategy"],
        [
            ["Large file uploads timing out via Express", "Failed uploads of heavy 3D/BIM or 4K videos", "Enforce MAX_UPLOAD_SIZE_MB now; migrate to presigned direct-to-S3 multipart uploads"],
            ["Ephemeral disk loss in cloud hosting", "Uploaded renders lost on container redeploy", "Mandate STORAGE_PROVIDER=s3 (S3/R2) in production or attach persistent volume"],
            ["Cross-tenant data leakage", "Client accesses another firm's project/files", "Enforce assertWorkspaceAccess + ownership checks in every service & automated tests"],
            ["Draft / internal note exposure", "Client views unfinished renders or studio notes", "Filter PENDING_INTERNAL_REVIEW & isInternal: true strictly on the backend"],
            ["Forwarded private review link", "Unauthorized external viewer accesses renders", "Support instant link revocation/rotation & apply tiled preview watermarks"],
            ["Role mismatch on signup", "New users land on wrong role dashboard", "Align /register default role to FIRM_OWNER and verify dashboard routing"],
            ["Unconfigured SMTP in production", "Clients miss review links or Change Order alerts", "Surface emailConfigured flag on /api/v1/health & add retry queue in next release"],
        ],
        col_widths=[CONTENT_W * 0.29, CONTENT_W * 0.29, CONTENT_W * 0.42],
    )

    story.append(h2("9.3 Open Questions"))
    story += bullets([
        "Should public /register strictly create FIRM_OWNER accounts only, or optionally expose a Visualization Studio (PROJECT_MANAGER) selector?",
        "Which payment gateway should be integrated first for milestone & Change Order invoices — Razorpay (India), Stripe (global), or both?",
        "What are the finalized maximum file-size limits and retention windows per file category (source CAD vs final renders)?",
        "Will Workspace.plan enforce hard quotas on active projects, storage GB, and internal seats at launch?",
        "Should Socket.IO replace 30-second notification polling for instant pin/comment updates in v1.1?",
        "Is WhatsApp Business notification integration required for Indian real estate developer clients from launch?",
        "Which interactive 3D formats (.glb/.gltf) will be formally certified for in-browser viewing?",
        "Should EmailOutbox be backed by an asynchronous retry worker queue (e.g., BullMQ / cron worker)?",
        "What exact legal terms (India DPDP Act, GDPR, NDA clauses) must appear on /review/[token] and signup?",
        "Should external clients be able to hold persistent login accounts in addition to zero-login /review/[token] links?",
        "Will studios require custom vanity domains (e.g., review.yourstudio.com) on higher subscription tiers?",
        "What automated backup retention window (e.g., daily 30-day snapshots) is required for MongoDB Atlas & S3/R2?",
    ])

    story.append(h2("9.4 Glossary"))
    story += styled_table(
        ["Term", "Meaning"],
        [
            ["PRD", "Product Requirements Document"],
            ["ArchViz", "Architectural Visualization (CGI rendering, virtual staging, walkthroughs)"],
            ["CGI", "Computer-Generated Imagery"],
            ["MVP", "Minimum Viable Product"],
            ["SaaS", "Software as a Service"],
            ["RBAC", "Role-Based Access Control"],
            ["JWT", "JSON Web Token"],
            ["ODM", "Object Data Modeling (Mongoose for MongoDB)"],
            ["CO (Change Order)", "Formal priced proposal for out-of-scope (ADDITIONAL_WORK) requests"],
            ["QA Gate", "Internal review stage (PENDING_INTERNAL_REVIEW → READY_FOR_OWNER)"],
            ["Pin Annotation", "Spatial (x, y) coordinate feedback attached to a specific render version"],
            ["UAT", "User Acceptance Testing"],
            ["LCP / INP / CLS", "Google Core Web Vitals performance metrics"],
            ["CAD / BIM", "Computer-Aided Design / Building Information Modeling"],
            ["CTA", "Call to Action"],
        ],
        col_widths=[CONTENT_W * 0.25, CONTENT_W * 0.75],
    )

    story.append(h2("9.5 References"))
    story += bullets([
        "<b>Frame.io:</b> https://frame.io/",
        "<b>MarkUp.io:</b> https://www.markup.io/",
        "<b>Krock.io:</b> https://krock.io/",
        "<b>Filestage:</b> https://filestage.io/",
        "<b>Ziflow:</b> https://www.ziflow.com/",
        "<b>Next.js Documentation:</b> https://nextjs.org/docs",
        "<b>Express.js Documentation:</b> https://expressjs.com/",
        "<b>MongoDB & Mongoose Documentation:</b> https://mongoosejs.com/docs/",
        "<b>Tailwind CSS Documentation:</b> https://tailwindcss.com/docs",
        "<b>AWS SDK for JavaScript v3 (S3 / R2):</b> https://docs.aws.amazon.com/AWSJavaScriptSDK/v3/latest/",
        "<b>sharp Image Processing:</b> https://sharp.pixelplumbing.com/",
    ])

    return story


def main():
    doc = PRDDocTemplate(
        OUTPUT_PDF,
        pagesize=A4,
        title="Archvizon Platform — Product Requirements Document",
        author="Archvizon Product Team",
        subject="Detailed Product Requirements Document for Archvizon",
    )
    story = build_story()
    doc.multiBuild(story)
    size_kb = os.path.getsize(OUTPUT_PDF) / 1024
    print(f"Generated: {OUTPUT_PDF} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    main()

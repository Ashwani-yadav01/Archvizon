const Project = require('../models/Project');
const Deliverable = require('../models/Deliverable');
const RevisionRequest = require('../models/RevisionRequest');
const ServiceRequest = require('../models/ServiceRequest');
const Assignment = require('../models/Assignment');
const User = require('../models/User');
const { ROLES } = require('../constants/roles');
const { getLatestDeliverablePerTrack } = require('../utils/revisionHelpers');

class AnalyticsService {
  async _buildProjectScopeFilter(user) {
    const isStaff = user.role === ROLES.ADMIN || user.role === ROLES.PROJECT_MANAGER;
    const projectFilter = {};
    if (user.workspaceId) {
      projectFilter.workspaceId = user.workspaceId;
    }

    if (user.role === ROLES.VISUALIZATION_ARTIST) {
      const assignments = await Assignment.find({ assignedTo: user._id || user.id }).select('projectId').lean();
      projectFilter._id = { $in: assignments.map((a) => a.projectId) };
    } else if (!isStaff) {
      if (user.organizationId) {
        projectFilter.$or = [{ ownerId: user._id || user.id }, { organizationId: user.organizationId }];
      } else {
        projectFilter.ownerId = user._id || user.id;
      }
    }

    return { isStaff, projectFilter };
  }

  /**
   * Comprehensive KPI Overview
   */
  async getOverviewMetrics(user) {
    const { isStaff, projectFilter } = await this._buildProjectScopeFilter(user);

    const projects = await Project.find(projectFilter).lean();
    const projectIds = projects.map((p) => p._id);

    const totalProjects = projects.length;
    const activeProjects = projects.filter((p) => !['COMPLETED', 'CANCELLED'].includes(p.status)).length;
    const completedProjects = projects.filter((p) => p.status === 'COMPLETED').length;

    // Deliverables & Revision stats in parallel
    const deliverableFilter = isStaff && !user.workspaceId ? {} : { projectId: { $in: projectIds } };
    const revisionFilter = isStaff && !user.workspaceId ? {} : { projectId: { $in: projectIds } };
    const [allDeliverables, totalRevisions] = await Promise.all([
      Deliverable.find(deliverableFilter).lean(),
      RevisionRequest.countDocuments(revisionFilter)
    ]);
    const latestDeliverables = getLatestDeliverablePerTrack(allDeliverables);
    const totalDeliverables = latestDeliverables.length;
    const approvedDeliverables = latestDeliverables.filter((d) => d.reviewStatus === 'APPROVED').length;

    const approvalRate = totalDeliverables > 0
      ? Math.round((approvedDeliverables / totalDeliverables) * 100)
      : 100;

    // Average turnaround time (days) for completed projects
    const completedList = projects.filter((p) => p.status === 'COMPLETED');
    let avgTurnaroundDays = 0;
    if (completedList.length > 0) {
      const totalDurationMs = completedList.reduce((acc, curr) => {
        const created = new Date(curr.createdAt).getTime();
        const updated = new Date(curr.updatedAt).getTime();
        return acc + Math.max(0, updated - created);
      }, 0);
      avgTurnaroundDays = Number((totalDurationMs / (completedList.length * 86400000)).toFixed(1));
    }

    return {
      totalProjects,
      activeProjects,
      completedProjects,
      totalDeliverables,
      approvedDeliverables,
      totalRevisions,
      approvalRate,
      avgTurnaroundDays
    };
  }

  /**
   * Project status distribution
   */
  async getStatusDistribution(user) {
    const { projectFilter: filter } = await this._buildProjectScopeFilter(user);

    const projects = await Project.find(filter).select('status').lean();

    const distribution = {
      DRAFT: 0,
      SUBMITTED: 0,
      UNDER_REVIEW: 0,
      AWAITING_INFORMATION: 0,
      ASSIGNED: 0,
      IN_PROGRESS: 0,
      INTERNAL_REVIEW: 0,
      OWNER_REVIEW: 0,
      REVISION_REQUESTED: 0,
      APPROVED: 0,
      COMPLETED: 0,
      CANCELLED: 0
    };

    for (const p of projects) {
      if (distribution[p.status] !== undefined) {
        distribution[p.status]++;
      }
    }

    return distribution;
  }

  /**
   * Requested services breakdown
   */
  async getServiceDemand(user) {
    const isStaff = user.role === ROLES.ADMIN || user.role === ROLES.PROJECT_MANAGER;
    let serviceFilter = {};

    if (!isStaff || user.workspaceId) {
      const projFilter = {};
      if (user.workspaceId) projFilter.workspaceId = user.workspaceId;
      if (!isStaff) {
        if (user.organizationId) {
          projFilter.$or = [{ ownerId: user._id || user.id }, { organizationId: user.organizationId }];
        } else {
          projFilter.ownerId = user._id || user.id;
        }
      }
      const userProjects = await Project.find(projFilter).select('_id').lean();
      serviceFilter.projectId = { $in: userProjects.map((p) => p._id) };
    }

    const services = await ServiceRequest.find(serviceFilter).select('serviceType').lean();

    const breakdown = {
      CGI_RENDERING: 0,
      VIRTUAL_STAGING: 0,
      VIRTUAL_WALKTHROUGH: 0
    };

    for (const s of services) {
      if (breakdown[s.serviceType] !== undefined) {
        breakdown[s.serviceType]++;
      }
    }

    return breakdown;
  }

  /**
   * Visualization Artist Velocity & Workload (Staff / PM only)
   */
  async getArtistVelocity(user) {
    if (user.role !== ROLES.ADMIN && user.role !== ROLES.PROJECT_MANAGER) {
      return [];
    }

    const artistQuery = { role: ROLES.VISUALIZATION_ARTIST, accountStatus: 'ACTIVE' };
    if (user.workspaceId) {
      artistQuery.workspaceId = user.workspaceId;
    }

    const artists = await User.find(artistQuery)
      .select('name email')
      .lean();

    let workspaceScope = {};
    if (user.workspaceId) {
      const workspaceProjects = await Project.find({ workspaceId: user.workspaceId }).select('_id').lean();
      workspaceScope = { projectId: { $in: workspaceProjects.map((p) => p._id) } };
    }

    const velocityReport = await Promise.all(
      artists.map(async (artist) => {
        const [assignmentCount, deliverablesUploaded, revisionsResponded] = await Promise.all([
          Assignment.countDocuments({ assignedTo: artist._id, ...workspaceScope }),
          Deliverable.countDocuments({ uploadedBy: artist._id, ...workspaceScope }),
          RevisionRequest.countDocuments({ 'response.respondedBy': artist._id, ...workspaceScope })
        ]);

        return {
          artistId: artist._id,
          name: artist.name,
          email: artist.email,
          assignedProjects: assignmentCount,
          deliverablesUploaded,
          revisionsResponded
        };
      })
    );

    return velocityReport;
  }

  /**
   * Overdue and high-risk projects tracking
   */
  async getDeadlineRisks(user) {
    const { projectFilter } = await this._buildProjectScopeFilter(user);
    const now = new Date();
    const threeDaysFromNow = new Date(Date.now() + 3 * 86400000);

    const baseFilter = {
      ...projectFilter,
      status: { $nin: ['COMPLETED', 'CANCELLED'] }
    };

    const activeProjects = await Project.find(baseFilter)
      .populate('ownerId', 'name email')
      .select('name projectCode deadline status clarificationRequest')
      .lean();

    const overdue = [];
    const approachingDeadline = [];
    const blockedOnClarification = [];

    for (const p of activeProjects) {
      if (p.deadline) {
        const d = new Date(p.deadline);
        if (d < now) {
          overdue.push(p);
        } else if (d <= threeDaysFromNow) {
          approachingDeadline.push(p);
        }
      }

      if (p.status === 'AWAITING_INFORMATION') {
        blockedOnClarification.push(p);
      }
    }

    return {
      overdueCount: overdue.length,
      approachingCount: approachingDeadline.length,
      blockedCount: blockedOnClarification.length,
      overdueProjects: overdue,
      approachingProjects: approachingDeadline,
      blockedProjects: blockedOnClarification
    };
  }
}

module.exports = new AnalyticsService();

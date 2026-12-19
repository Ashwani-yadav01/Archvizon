const mongoose = require('mongoose');
const Workspace = require('../models/Workspace');
const Project = require('../models/Project');
const User = require('../models/User');
const Asset = require('../models/Asset');
const { getLimitsForPlan } = require('../constants/planLimits');

async function assertWorkspacePlanQuota(workspaceId, resourceType, incomingBytes = 0) {
  if (!workspaceId) return;
  const dbReady = mongoose.connection.readyState === 1;
  const hasMockWorkspace = Boolean(Workspace.findById && Workspace.findById.mock);
  if (!dbReady && !hasMockWorkspace) return;

  const workspace = await Workspace.findById(workspaceId).select('plan status').lean();
  if (!workspace) return;

  const limits = getLimitsForPlan(workspace.plan);

  if (resourceType === 'projects' && Number.isFinite(limits.maxProjects)) {
    const count = await Project.countDocuments({ workspaceId });
    if (count >= limits.maxProjects) {
      const err = new Error(
        `Workspace plan (${workspace.plan}) limit reached: maximum ${limits.maxProjects} projects allowed. Please upgrade your plan.`
      );
      err.statusCode = 403;
      throw err;
    }
  }

  if (resourceType === 'members' && Number.isFinite(limits.maxMembers)) {
    const count = await User.countDocuments({ workspaceId, accountStatus: { $ne: 'SUSPENDED' } });
    if (count >= limits.maxMembers) {
      const err = new Error(
        `Workspace plan (${workspace.plan}) limit reached: maximum ${limits.maxMembers} team members allowed. Please upgrade your plan.`
      );
      err.statusCode = 403;
      throw err;
    }
  }

  if (resourceType === 'storage' && Number.isFinite(limits.maxStorageBytes)) {
    const agg = await Asset.aggregate([
      { $match: { workspaceId: new mongoose.Types.ObjectId(workspaceId.toString()) } },
      { $group: { _id: null, totalBytes: { $sum: '$size' } } }
    ]);
    const currentBytes = agg?.[0]?.totalBytes || 0;
    if (currentBytes + Number(incomingBytes || 0) > limits.maxStorageBytes) {
      const limitMb = Math.round(limits.maxStorageBytes / (1024 * 1024));
      const err = new Error(
        `Workspace plan (${workspace.plan}) storage quota exceeded (${limitMb} MB limit). Please upgrade your plan.`
      );
      err.statusCode = 403;
      throw err;
    }
  }
}

module.exports = {
  assertWorkspacePlanQuota
};

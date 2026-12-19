const PLAN_LIMITS = {
  FREE: {
    maxProjects: 5,
    maxMembers: 5,
    maxStorageBytes: 500 * 1024 * 1024 // 500 MB
  },
  STARTER: {
    maxProjects: 25,
    maxMembers: 15,
    maxStorageBytes: 5 * 1024 * 1024 * 1024 // 5 GB
  },
  PRO: {
    maxProjects: 100,
    maxMembers: 50,
    maxStorageBytes: 25 * 1024 * 1024 * 1024 // 25 GB
  },
  ENTERPRISE: {
    maxProjects: Infinity,
    maxMembers: Infinity,
    maxStorageBytes: Infinity
  }
};

function getLimitsForPlan(plan = 'FREE') {
  const key = String(plan || 'FREE').toUpperCase();
  return PLAN_LIMITS[key] || PLAN_LIMITS.FREE;
}

module.exports = {
  PLAN_LIMITS,
  getLimitsForPlan
};

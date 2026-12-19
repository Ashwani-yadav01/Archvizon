'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  Plus,
  Box,
  Sparkles,
  Camera,
  FileCheck2,
  Copy,
  Trash2,
  Edit3,
  Search,
  RefreshCw,
  FolderKanban,
  Building,
  Layers,
  ArrowRight,
  MoreVertical,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Building2
} from 'lucide-react';
import StatusBadge from '../common/StatusBadge';
import projectService from '../../services/projectService';
import organizationService from '../../services/organizationService';
import { getAssetUrl } from '../../utils/assetUrl';

const OrganizationWorkspace = dynamic(() => import('../organization/OrganizationWorkspace'), {
  loading: () => <div className="arch-card p-12 text-center text-xs text-slate-400">Loading workspace...</div>
});

export default function FirmDashboard({ user }) {
  const [activeTab, setActiveTab] = useState('PROJECTS');
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [propertyFilter, setPropertyFilter] = useState('ALL');
  const [activeMenuId, setActiveMenuId] = useState(null);
  const [isFirstOrgOwner, setIsFirstOrgOwner] = useState(false);

  // Rename modal state
  const [renamingProject, setRenamingProject] = useState(null);
  const [newName, setNewName] = useState('');
  const [renamingLoading, setRenamingLoading] = useState(false);

  const fetchProjects = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const [data, org] = await Promise.all([
        projectService.getProjects({ limit: 100 }),
        organizationService.getMyOrganization().catch(() => null)
      ]);
      setProjects(data.projects || []);
      const currentUserId = (user?._id || user?.id || '').toString();
      const orgOwnerId = (org?.ownerId?._id || org?.ownerId?.id || org?.ownerId || '').toString();
      setIsFirstOrgOwner(
        Boolean(currentUserId && orgOwnerId && currentUserId === orgOwnerId && user?.role === 'FIRM_OWNER')
      );
    } catch (err) {
      console.error('Error fetching firm projects:', err);
      setError(err.message || 'Failed to load projects');
    } finally {
      setLoading(false);
    }
  }, [user?._id, user?.id, user?.role]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const handleDuplicate = async (projectId, e) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveMenuId(null);
    try {
      await projectService.duplicateProject(projectId);
      setActionSuccess('Project duplicated successfully!');
      setTimeout(() => setActionSuccess(''), 3500);
      await fetchProjects();
    } catch (err) {
      setError(err.message || 'Failed to duplicate project');
      setTimeout(() => setError(''), 4000);
    }
  };

  const handleDelete = async (projectId, projectName, e) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveMenuId(null);
    if (!confirm(`Are you sure you want to delete "${projectName}"?`)) return;

    try {
      await projectService.deleteProject(projectId);
      setActionSuccess('Project deleted successfully.');
      setTimeout(() => setActionSuccess(''), 3500);
      await fetchProjects();
    } catch (err) {
      setError(err.message || 'Failed to delete project.');
      setTimeout(() => setError(''), 4000);
    }
  };

  const handleOpenRename = (project, e) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveMenuId(null);
    setRenamingProject(project);
    setNewName(project.name);
  };

  const handleSaveRename = async (e) => {
    e.preventDefault();
    if (!newName.trim() || !renamingProject) return;

    try {
      setRenamingLoading(true);
      await projectService.updateProject(renamingProject._id, { name: newName.trim() });
      setRenamingProject(null);
      setActionSuccess('Project renamed successfully!');
      setTimeout(() => setActionSuccess(''), 3500);
      await fetchProjects();
    } catch (err) {
      setError(err.message || 'Failed to rename project');
      setTimeout(() => setError(''), 4000);
    } finally {
      setRenamingLoading(false);
    }
  };

  const filteredProjects = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return projects.filter((p) => {
      const matchesSearch =
        p.name.toLowerCase().includes(q) ||
        (p.projectCode && p.projectCode.toLowerCase().includes(q)) ||
        (p.description && p.description.toLowerCase().includes(q));
      const matchesType = propertyFilter === 'ALL' || p.propertyType === propertyFilter;
      return matchesSearch && matchesType;
    });
  }, [projects, searchQuery, propertyFilter]);

  return (
    <div className="space-y-8">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2.5 mb-1 flex-wrap">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              {user?.organization ? `${user.organization} Workspace` : 'Firm Studio Workspace'}
            </h1>
            <StatusBadge status="FIRM_OWNER" label="Firm Owner" />
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Welcome back, {user?.name}. Create visualization projects, manage Project Managers &amp; Visualization Artists, and review final deliverables.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchProjects}
            className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shadow-sm"
            title="Refresh projects"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <Link
            href="/projects/new"
            className="arch-button-primary flex items-center gap-2 shadow-lg shadow-sky-600/20"
          >
            <Plus className="w-4 h-4" />
            <span>New Project</span>
          </Link>
        </div>
      </div>

      {actionSuccess && (
        <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Primary Section Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 text-xs overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setActiveTab('PROJECTS')}
          className={`pb-2.5 px-3.5 font-semibold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'PROJECTS'
              ? 'border-sky-600 text-sky-600 dark:border-sky-400 dark:text-sky-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <FolderKanban className="w-4 h-4" />
          <span>Firm Projects ({projects.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('FIRM')}
          className={`pb-2.5 px-3.5 font-semibold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'FIRM'
              ? 'border-sky-600 text-sky-600 dark:border-sky-400 dark:text-sky-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Firm Workspace &amp; Staff</span>
        </button>
      </div>

      {activeTab === 'FIRM' && <OrganizationWorkspace currentUser={user} />}

      {activeTab === 'PROJECTS' && (
        <>
          {/* Metrics Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="arch-card p-5">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wider font-mono">Total Projects</p>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{projects.length}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-sky-600 dark:text-sky-400">
                  <FolderKanban className="w-5 h-5" />
                </div>
              </div>
              <p className="text-[11px] text-slate-500 mt-3">Firm visualization projects</p>
            </div>

            <div className="arch-card p-5">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wider font-mono">In Production</p>
                  <p className="text-2xl font-bold text-sky-600 dark:text-sky-400 mt-1">
                    {projects.filter((p) => ['ASSIGNED', 'IN_PROGRESS', 'INTERNAL_REVIEW'].includes(p.status)).length}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-sky-50 dark:bg-sky-950/80 border border-sky-200 dark:border-sky-800/80 text-sky-600 dark:text-sky-400">
                  <Box className="w-5 h-5" />
                </div>
              </div>
              <p className="text-[11px] text-slate-500 mt-3">Active modeling &amp; rendering</p>
            </div>

            <div className="arch-card p-5">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wider font-mono">Owner Review</p>
                  <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                    {projects.filter((p) => p.status === 'OWNER_REVIEW').length}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/80 border border-amber-200 dark:border-amber-800/80 text-amber-600 dark:text-amber-400">
                  <Sparkles className="w-5 h-5" />
                </div>
              </div>
              <p className="text-[11px] text-slate-500 mt-3">Ready for your review</p>
            </div>

            <div className="arch-card p-5">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wider font-mono">Completed</p>
                  <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                    {projects.filter((p) => ['APPROVED', 'COMPLETED'].includes(p.status)).length}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-800/80 text-emerald-600 dark:text-emerald-400">
                  <Camera className="w-5 h-5" />
                </div>
              </div>
              <p className="text-[11px] text-slate-500 mt-3">Approved final deliverables</p>
            </div>
          </div>

          {/* Filter and Search Bar */}
          <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-2 sm:pb-0 text-xs">
              {[
                { id: 'ALL', label: 'All Types' },
                { id: 'RESIDENTIAL', label: 'Residential' },
                { id: 'COMMERCIAL', label: 'Commercial' },
                { id: 'MIXED_USE', label: 'Mixed-Use' },
                { id: 'HOSPITALITY', label: 'Hospitality' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setPropertyFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap ${
                    propertyFilter === tab.id
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 border border-slate-200 dark:border-slate-800 shadow-sm'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search projects or codes..."
                className="arch-input pl-9 text-xs py-2"
              />
            </div>
          </div>

          {/* Projects Grid */}
          {loading ? (
            <div className="arch-card p-12 text-center text-slate-500 dark:text-slate-400">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-3 text-sky-600 dark:text-sky-400" />
              <p className="text-xs">Loading firm projects...</p>
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className="arch-card p-12 text-center">
              <div className="max-w-md mx-auto space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800/80 flex items-center justify-center text-sky-600 dark:text-sky-400 mx-auto">
                  <Box className="w-7 h-7" />
                </div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  {projects.length === 0 ? 'No architectural projects yet' : 'No matching projects found'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {projects.length === 0
                    ? 'Create your first visualization project, upload architectural plans, and assign a Project Manager and Visualization Artists.'
                    : 'Try adjusting your search criteria or resetting the property type filter.'}
                </p>
                {projects.length === 0 && (
                  <div className="pt-2">
                    <Link href="/projects/new" className="arch-button-primary text-xs inline-flex items-center gap-2">
                      <Plus className="w-4 h-4" />
                      <span>Create First Project</span>
                    </Link>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredProjects.map((project) => (
                <div
                  key={project._id}
                  className="arch-card flex flex-col justify-between overflow-hidden group hover:border-sky-500/60 transition-all shadow-md hover:shadow-xl"
                >
                  <div className="p-5 pb-4 space-y-4">
                    <div className="flex justify-between items-center relative">
                      <span className="font-mono text-[11px] text-sky-700 dark:text-sky-400 font-semibold bg-sky-50 dark:bg-sky-950/70 px-2 py-0.5 rounded border border-sky-200 dark:border-sky-800/60">
                        {project.projectCode || 'DRAFT'}
                      </span>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={project.status} />
                        <div className="relative">
                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              setActiveMenuId(activeMenuId === project._id ? null : project._id);
                            }}
                            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                            title="Project options"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {activeMenuId === project._id && (
                            <div
                              className="absolute right-0 mt-1 w-36 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl z-20 py-1 text-xs divide-y divide-slate-100 dark:divide-slate-800"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                onClick={(e) => handleOpenRename(project, e)}
                                className="w-full text-left px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center gap-2"
                              >
                                <Edit3 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                                <span>Rename</span>
                              </button>
                              <button
                                onClick={(e) => handleDuplicate(project._id, e)}
                                className="w-full text-left px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center gap-2"
                              >
                                <Copy className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                                <span>Duplicate</span>
                              </button>
                              {(project.status === 'DRAFT' || isFirstOrgOwner || user?.role === 'FIRM_OWNER') && (
                                <button
                                  onClick={(e) => handleDelete(project._id, project.name, e)}
                                  className="w-full text-left px-3 py-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center gap-2"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <Link
                      href={`/projects/${project._id}`}
                      className="block relative h-32 rounded-xl bg-gradient-to-br from-slate-100 via-slate-50 to-sky-50 dark:from-slate-900 dark:via-slate-950 dark:to-sky-950/40 border border-slate-200 dark:border-slate-800/80 group-hover:border-sky-500/40 transition-colors overflow-hidden flex items-center justify-center cursor-pointer"
                    >
                      {project.thumbnailUrl ? (
                        <img
                          src={getAssetUrl(project.thumbnailUrl)}
                          alt={project.name}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="text-center space-y-1 select-none pointer-events-none">
                          <div className="w-10 h-10 rounded-xl bg-sky-100 dark:bg-sky-900/40 border border-sky-200 dark:border-sky-700/60 flex items-center justify-center text-sky-600 dark:text-sky-400 mx-auto group-hover:scale-110 transition-transform shadow-inner">
                            <Layers className="w-5 h-5" />
                          </div>
                          <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider block">
                            {project.organizationId?.name || 'Firm Visualization Project'}
                          </span>
                        </div>
                      )}
                      <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-white/80 dark:bg-black/60 backdrop-blur-sm border border-slate-200 dark:border-slate-800 text-[10px] font-mono text-slate-700 dark:text-slate-300 flex items-center gap-1 shadow-sm">
                        <span>Open Project</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </div>
                    </Link>

                    <div>
                      <Link
                        href={`/projects/${project._id}`}
                        className="text-base font-semibold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-300 transition-colors line-clamp-1"
                      >
                        {project.name}
                      </Link>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2 min-h-[32px]">
                        {project.description || 'Architectural visualization brief ready for team assignment.'}
                      </p>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1 font-mono">
                      <div className="flex items-center gap-1.5">
                        <Building className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                        <span>{project.propertyType?.replace(/_/g, ' ')}</span>
                      </div>
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold text-[10px]">
                        {project.agreement?.budget > 0
                          ? `${project.agreement.currency === 'USD' ? '$' : project.agreement.currency === 'EUR' ? '€' : project.agreement.currency === 'GBP' ? '£' : '₹'}${Number(project.agreement.budget).toLocaleString('en-IN')} • ${project.agreement.includedRevisionRounds ?? 2} rounds`
                          : `${project.agreement?.includedRevisionRounds ?? 2} rounds included`}
                      </span>
                    </div>
                  </div>

                  {/* Action Strip */}
                  <div className="p-3 bg-slate-50 dark:bg-slate-900/70 border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-1.5 text-center text-xs">
                    <Link
                      href={`/projects/${project._id}?tab=TEAM`}
                      className="py-1.5 px-1 rounded-lg bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 transition flex flex-col items-center gap-1"
                      title="Assign Project Manager & Artists"
                    >
                      <Layers className="w-3.5 h-3.5 text-sky-500" />
                      <span className="text-[10px] font-medium">Assign Team</span>
                    </Link>

                    <Link
                      href={`/projects/${project._id}?tab=BRIEF`}
                      className="py-1.5 px-1 rounded-lg bg-emerald-50 hover:bg-emerald-600 dark:bg-emerald-600/10 dark:hover:bg-emerald-600/30 border border-emerald-200 hover:border-emerald-600 dark:border-emerald-500/30 dark:hover:border-emerald-500/60 text-emerald-700 hover:text-white dark:text-emerald-300 transition flex flex-col items-center gap-1"
                      title="View Original Agreement & Scope"
                    >
                      <FileCheck2 className="w-3.5 h-3.5" />
                      <span className="text-[10px] font-medium">Agreement</span>
                    </Link>

                    <Link
                      href={`/projects/${project._id}?tab=DELIVERABLES`}
                      className="py-1.5 px-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white transition flex flex-col items-center gap-1"
                      title="Review & Approve Deliverables"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                      <span className="text-[10px] font-medium">Deliverables</span>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Rename Modal */}
      {renamingProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 dark:bg-black/80 backdrop-blur-sm">
          <div className="max-w-sm w-full arch-card p-6 space-y-4 border-slate-200 dark:border-slate-700 shadow-2xl bg-white dark:bg-slate-900">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Rename Project</h3>
            <form onSubmit={handleSaveRename} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Project Name</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="arch-input text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRenamingProject(null)}
                  className="arch-button-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={renamingLoading}
                  className="arch-button-primary text-xs"
                >
                  {renamingLoading ? 'Saving...' : 'Save Name'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

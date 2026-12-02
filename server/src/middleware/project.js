const { Project } = require('../models');
const { notFound, forbidden, asyncHandler, isValidId } = require('../utils/http');

/**
 * Load `req.params.projectId` and make sure the authenticated user is a member.
 * Non-members get a 404 so project existence is not leaked.
 * Sets `req.project` and `req.membership`.
 */
const loadProject = asyncHandler(async (req, _res, next) => {
  const { projectId } = req.params;
  if (!isValidId(projectId)) throw notFound('Project not found');

  const project = await Project.findById(projectId);
  if (!project) throw notFound('Project not found');

  const membership = project.findMember(req.user._id);
  if (!membership) throw notFound('Project not found');

  req.project = project;
  req.membership = membership;
  next();
});

/**
 * Restrict a route to project members holding one of the given roles.
 * Must run after `loadProject`.
 */
const requireProjectRole = (...roles) =>
  function projectRoleGuard(req, _res, next) {
        const member = req.project.members.find(
      (m) => roles.includes(m.role) && String(m.user) === String(req.user._id)
    );
    if (!member) return next(forbidden(`Requires project role: ${roles.join(' or ')}`));
    return next();
  };

module.exports = { loadProject, requireProjectRole };

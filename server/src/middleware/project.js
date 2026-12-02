
const { Project } = require('../models');

const {
  notFound,
  forbidden,
  asyncHandler,
  isValidId,
} = require('../utils/http');

/**
 * Load req.params.projectId and verify that
 * the authenticated user is a project member.
 *
 * Non-members receive 404 so project existence
 * is not exposed.
 *
 * Sets:
 * req.project
 * req.membership
 */
const loadProject = asyncHandler(async (req, _res, next) => {
  const { projectId } = req.params;

  // Validate project ID
  if (!isValidId(projectId)) {
    throw notFound('Project not found');
  }

  // Find project
  const project = await Project.findById(projectId);

  if (!project) {
    throw notFound('Project not found');
  }

  // Verify project membership
  const membership = project.findMember(req.user._id);

  if (!membership) {
    throw notFound('Project not found');
  }

  // Attach project and membership to request
  req.project = project;
  req.membership = membership;

  next();
});

/**
 * Restrict routes to users with specified project roles.
 *
 * Must run after loadProject.
 *
 * Example:
 * requireProjectRole('owner', 'admin')
 */
const requireProjectRole = (...roles) =>
  function projectRoleGuard(req, _res, next) {
    // Ensure loadProject middleware has executed
    if (!req.project || !req.membership) {
      return next(notFound('Project not found'));
    }

    // Check actual membership role
    if (!roles.includes(req.membership.role)) {
      return next(
        forbidden(
          `Requires project role: ${roles.join(' or ')}`
        )
      );
    }

    return next();
  };

module.exports = {
  loadProject,
  requireProjectRole,
};

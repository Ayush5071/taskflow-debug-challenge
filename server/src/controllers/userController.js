const { User, Task, Project } = require('../models');
const { signAccessToken } = require('../services/tokenService');
const { toTaskDTO, parseList } = require('../services/taskService');
const { asyncHandler, pick, unauthorized } = require('../utils/http');

const getProfile = (req, res) => {
  res.json({ user: req.user });
};

const updateProfile = asyncHandler(async (req, res) => {
  const updates = pick(req.body, ['name', 'title', 'bio', 'avatarColor']);
  for (const key of Object.keys(updates)) {
    if (typeof updates[key] === 'string') updates[key] = updates[key].trim();
  }
  req.user.set(updates);
  await req.user.save();
  res.json({ user: req.user });
});

const changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+passwordHash');
  const valid = await user.verifyPassword(req.body.currentPassword);
  if (!valid) throw unauthorized('Current password is incorrect');

  await user.setPassword(req.body.newPassword);
  user.tokenVersion += 1; // revoke all existing sessions
  await user.save();

  res.json({ token: signAccessToken(user), user });
});

/**
 * Tasks assigned to the current user across the projects they currently belong to.
 * Optional `status` filter (comma separated).
 */
const myTasks = asyncHandler(async (req, res) => {
  const memberProjects = await Project.find({ 'members.user': req.user._id }).select('_id');
  const filter = {
    assignee: req.user._id,
    project: { $in: memberProjects.map((p) => p._id) },
  };
  if (req.query.status) filter.status = { $in: parseList(req.query.status, Task.STATUSES, 'status') };

  const tasks = await Task.find(filter)
    .sort({ dueDate: 1, _id: 1 })
    .limit(100)
    .populate('assignee', 'name email avatarColor')
    .populate('reporter', 'name email avatarColor');

  const projectIds = [...new Set(tasks.map((t) => String(t.project)))];
  const projects = await Project.find({ _id: { $in: projectIds } }).select('name key color');
  const projectById = new Map(projects.map((p) => [String(p._id), p]));

  res.json({
    data: tasks.map((t) => {
      const p = projectById.get(String(t.project));
      return {
        ...toTaskDTO(t),
        projectSummary: p ? { id: String(p._id), name: p.name, key: p.key, color: p.color } : null,
      };
    }),
  });
});

module.exports = { getProfile, updateProfile, changePassword, myTasks };
const { Project, Task, Activity, User } = require('../models');
const { recordActivity } = require('../services/activityService');
const { asyncHandler, pick, badRequest, conflict, notFound, isValidId } = require('../utils/http');

function toProjectDTO(project, extra = {}) {
  const obj = typeof project.toObject === 'function' ? project.toObject() : project;
  return {
    id: String(obj._id),
    name: obj.name,
    key: obj.key,
    description: obj.description || '',
    color: obj.color,
    owner: String(obj.owner?._id || obj.owner),
    members: (obj.members || []).map((m) => ({
      user: User.toSummary(m.user),
      role: m.role,
      joinedAt: m.joinedAt,
    })),
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
    ...extra,
  };
}

/* ------------------------------ projects ------------------------------ */

const listProjects = asyncHandler(async (req, res) => {
  const projects = await Project.find({ 'members.user': req.user._id })
    .sort({ updatedAt: -1, _id: -1 })
    .populate('members.user', 'name email avatarColor');

  const ids = projects.map((p) => p._id);
  const counts = await Task.aggregate([
    { $match: { project: { $in: ids } } },
    {
      $group: {
        _id: '$project',
        total: { $sum: 1 },
        done: { $sum: { $cond: [{ $eq: ['$status', 'done'] }, 1, 0] } },
      },
    },
  ]);
  const countById = new Map(counts.map((c) => [String(c._id), c]));

  res.json({
    data: projects.map((p) => {
      const c = countById.get(String(p._id));
      const membership = p.findMember(req.user._id);
      return toProjectDTO(p, {
        myRole: membership ? membership.role : null,
        taskCounts: { total: c ? c.total : 0, done: c ? c.done : 0 },
      });
    }),
  });
});

const createProject = asyncHandler(async (req, res) => {
  const data = pick(req.body, ['name', 'key', 'description', 'color']);
  const project = await Project.create({
    ...data,
    owner: req.user._id,
    members: [{ user: req.user._id, role: 'admin' }],
  });
  await recordActivity({ project: project._id, actor: req.user._id, action: 'project.created' });
  await project.populate('members.user', 'name email avatarColor');
  res.status(201).json({ project: toProjectDTO(project, { myRole: 'admin' }) });
});

const getProject = asyncHandler(async (req, res) => {
  await req.project.populate('members.user', 'name email avatarColor');
  res.json({ project: toProjectDTO(req.project, { myRole: req.membership.role }) });
});

const updateProject = asyncHandler(async (req, res) => {
  const updates = pick(req.body, ['name', 'description', 'color']);
  const changes = Object.keys(updates)
    .filter((k) => req.project[k] !== updates[k])
    .map((k) => ({ field: k, from: req.project[k], to: updates[k] }));
  req.project.set(updates);
  await req.project.save();
  if (changes.length) {
    await recordActivity({ project: req.project._id, actor: req.user._id, action: 'project.updated', changes });
  }
  await req.project.populate('members.user', 'name email avatarColor');
  res.json({ project: toProjectDTO(req.project, { myRole: req.membership.role }) });
});

const deleteProject = asyncHandler(async (req, res) => {
  const projectId = req.project._id;
  await Promise.all([Task.deleteMany({ project: projectId }), Activity.deleteMany({ project: projectId })]);
  await req.project.deleteOne();
  res.status(204).end();
});

/* ------------------------------ members ------------------------------- */

const listMembers = asyncHandler(async (req, res) => {
  await req.project.populate('members.user', 'name email avatarColor title');
  res.json({
    data: req.project.members.map((m) => ({
      user: { ...User.toSummary(m.user), title: m.user?.title || '' },
      role: m.role,
      joinedAt: m.joinedAt,
    })),
  });
});

const addMember = asyncHandler(async (req, res) => {
  const email = req.body.email.trim().toLowerCase();
  const role = req.body.role || 'member';

  const user = await User.findOne({ email });
  if (!user) throw notFound('No user with that email address');
  if (req.project.findMember(user._id)) throw conflict('User is already a member of this project', 'ALREADY_MEMBER');

  req.project.members.push({ user: user._id, role });
  await req.project.save();
  await recordActivity({
    project: req.project._id,
    actor: req.user._id,
    action: 'member.added',
    meta: { user: String(user._id), name: user.name, role },
  });

  res.status(201).json({ member: { user: User.toSummary(user), role, joinedAt: new Date() } });
});

function adminCount(project) {
  return project.members.filter((m) => m.role === 'admin').length;
}

const updateMemberRole = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  if (!isValidId(userId)) throw notFound('Member not found');
  const member = req.project.findMember(userId);
  if (!member) throw notFound('Member not found');

  const { role } = req.body;
  if (member.role === 'admin' && role !== 'admin' && adminCount(req.project) === 1) {
    throw badRequest('A project must keep at least one admin');
  }

  const previous = member.role;
  member.role = role;
  await req.project.save();
  if (previous !== role) {
    await recordActivity({
      project: req.project._id,
      actor: req.user._id,
      action: 'member.role_changed',
      changes: [{ field: 'role', from: previous, to: role }],
      meta: { user: String(userId) },
    });
  }
  res.json({ member: { user: { id: String(userId) }, role } });
});

const removeMember = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  if (!isValidId(userId)) throw notFound('Member not found');
  const member = req.project.findMember(userId);
  if (!member) throw notFound('Member not found');

  if (member.role === 'admin' && adminCount(req.project) === 1) {
    throw badRequest('A project must keep at least one admin');
  }

  req.project.members.pull(member._id);
  await req.project.save();

  // Open tasks of a removed member go back to the unassigned pool
  await Task.updateMany(
    { project: req.project._id, assignee: member.user, status: { $ne: 'done' } },
    { $set: { assignee: null } }
  );

  await recordActivity({
    project: req.project._id,
    actor: req.user._id,
    action: 'member.removed',
    meta: { user: String(userId) },
  });
  res.status(204).end();
});

module.exports = {
  toProjectDTO,
  listProjects,
  createProject,
  getProject,
  updateProject,
  deleteProject,
  listMembers,
  addMember,
  updateMemberRole,
  removeMember,
};

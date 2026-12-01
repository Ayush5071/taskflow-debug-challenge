const { Activity } = require('../models');
const { toActivityDTO } = require('../services/activityService');
const { parsePagination } = require('../services/taskService');
const { asyncHandler, badRequest, isValidId } = require('../utils/http');

/**
 * Project activity feed, newest first. Optional `taskId` narrows the feed to
 * one task's history.
 */
const listActivity = asyncHandler(async (req, res) => {
  const { taskId } = req.query;
  if (taskId !== undefined && !isValidId(String(taskId))) {
    throw badRequest('Invalid taskId', [{ field: 'taskId', message: 'Must be a valid id' }]);
  }

  const filter = taskId ? { project: req.project._id, task: taskId } : { project: req.project._id };
  const { page, limit } = parsePagination({ page: req.query.page, limit: req.query.limit || 20 });

  const [total, rows] = await Promise.all([
    Activity.countDocuments(filter),
    Activity.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('actor', 'name email avatarColor'),
  ]);

  const totalPages = Math.ceil(total / limit);
  res.json({
    data: rows.map(toActivityDTO),
    pagination: { page, limit, total, totalPages, hasNextPage: page < totalPages, hasPrevPage: page > 1 },
  });
});

module.exports = { listActivity };

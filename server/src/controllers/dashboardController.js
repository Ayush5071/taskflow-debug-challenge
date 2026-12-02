const { getProjectDashboard } = require('../services/dashboardService');
const { asyncHandler } = require('../utils/http');

const projectDashboard = asyncHandler(async (req, res) => {
  const dashboard = await getProjectDashboard(req.project._id);
  res.json({ dashboard });
});

module.exports = { projectDashboard };

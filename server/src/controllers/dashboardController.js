const { getProjectDashboard } = require('../services/dashboardService');
const { asyncHandler } = require('../utils/http');

const projectDashboard = asyncHandler(async (req, res) => {
  const dashboard = await getProjectDashboard(req.params.projectId);
  res.json({ dashboard });
});

module.exports = { projectDashboard };

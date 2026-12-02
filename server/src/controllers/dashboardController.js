
const { getProjectDashboard } = require('../services/dashboardService');
const { asyncHandler } = require('../utils/http');

/**
 * Get project dashboard statistics.
 *
 * Requires loadProject middleware before this controller.
 */
const projectDashboard = asyncHandler(async (req, res) => {
  const dashboard = await getProjectDashboard(
    req.project._id
  );

  res.json({
    dashboard,
  });
});

module.exports = {
  projectDashboard,
};

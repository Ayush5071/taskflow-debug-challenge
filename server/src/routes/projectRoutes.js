const express = require('express');
const projects = require('../controllers/projectController');
const tasks = require('../controllers/taskController');
const dashboard = require('../controllers/dashboardController');
const activity = require('../controllers/activityController');
const { Task, Project } = require('../models');
const { authenticate } = require('../middleware/auth');
const { loadProject, requireProjectRole } = require('../middleware/project');
const { validateBody } = require('../middleware/validate');

const router = express.Router();
router.use(authenticate);

const isAdmin = requireProjectRole('admin');

/* ------------------------------ schemas ------------------------------- */

const projectSchema = {
  name: { type: 'string', required: true, min: 2, max: 80 },
  key: {
    type: 'string',
    required: true,
    pattern: /^[A-Za-z][A-Za-z0-9]{1,5}$/,
    patternMessage: 'key must be 2-6 letters/digits starting with a letter',
  },
  description: { type: 'string', max: 1000 },
  color: { type: 'string', max: 20 },
};

const projectUpdateSchema = {
  name: projectSchema.name,
  description: projectSchema.description,
  color: projectSchema.color,
};

const taskSchema = {
  title: { type: 'string', required: true, min: 2, max: 160 },
  description: { type: 'string', max: 5000 },
  status: { type: 'string', enum: Task.STATUSES },
  priority: { type: 'string', enum: Task.PRIORITIES },
  assignee: { type: 'id', nullable: true },
  dueDate: { type: 'date', nullable: true },
  labels: { type: 'stringArray', max: 8 },
};

const taskUpdateSchema = { ...taskSchema, version: { type: 'integer', min: 0 } };

/* ------------------------------ projects ------------------------------ */

router.get('/', projects.listProjects);
router.post('/', validateBody(projectSchema), projects.createProject);
router.get('/:projectId', loadProject, projects.getProject);
router.patch('/:projectId', loadProject, isAdmin, validateBody(projectUpdateSchema, { partial: true }), projects.updateProject);
router.delete('/:projectId', loadProject, isAdmin, projects.deleteProject);

/* ------------------------------ members ------------------------------- */

router.get('/:projectId/members', loadProject, projects.listMembers);
router.post(
  '/:projectId/members',
  loadProject,
  isAdmin,
  validateBody({
    email: { type: 'string', required: true, max: 254 },
    role: { type: 'string', enum: Project.ROLES },
  }),
  projects.addMember
);
router.patch(
  '/:projectId/members/:userId',
  loadProject,
  isAdmin,
  validateBody({ role: { type: 'string', required: true, enum: Project.ROLES } }),
  projects.updateMemberRole
);
router.delete('/:projectId/members/:userId', loadProject, isAdmin, projects.removeMember);

/* ------------------------------- tasks -------------------------------- */

router.get('/:projectId/tasks', loadProject, tasks.listTasks);
router.post('/:projectId/tasks', loadProject, validateBody(taskSchema), tasks.createTask);
router.get('/:projectId/tasks/:taskId', loadProject, tasks.getTask);
router.patch('/:projectId/tasks/:taskId', loadProject, validateBody(taskUpdateSchema, { partial: true }), tasks.updateTask);
router.delete('/:projectId/tasks/:taskId', loadProject, isAdmin, tasks.deleteTask);

/* ------------------------- dashboard & activity ----------------------- */

router.get('/:projectId/dashboard', loadProject, dashboard.projectDashboard);
router.get('/:projectId/activity', loadProject, activity.listActivity);

module.exports = router;

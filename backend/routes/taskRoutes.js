const express = require('express');
const router = express.Router();
const TaskController = require('../controllers/taskController');
const authMiddleware = require('../middleware/authMiddleware');

// Assign task: Only Team Lead can assign
router.post('/assign', authMiddleware(['TEAM_LEAD']), TaskController.createTask);
// View all tasks: HR and Team Lead
router.get('/', authMiddleware(['HR', 'TEAM_LEAD']), TaskController.getAllTasks);
// Update status: Team Lead
router.put('/:id/status', authMiddleware(['TEAM_LEAD']), TaskController.updateTaskStatus);

module.exports = router;

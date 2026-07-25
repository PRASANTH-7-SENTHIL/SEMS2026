const express = require('express');
const router = express.Router();
const EmployeeController = require('../controllers/employeeController');
const authMiddleware = require('../middleware/authMiddleware');

// Both HR and Team Leads can register employees, and both can view
router.post('/', authMiddleware(['HR', 'TEAM_LEAD']), EmployeeController.registerEmployee);
router.post('/register', authMiddleware(['HR', 'TEAM_LEAD']), EmployeeController.registerEmployee);
router.get('/', authMiddleware(['HR', 'TEAM_LEAD']), EmployeeController.getAllEmployees);
router.delete('/:id', authMiddleware(['HR', 'TEAM_LEAD']), EmployeeController.deleteEmployee);

module.exports = router;

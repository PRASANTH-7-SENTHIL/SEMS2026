const express = require('express');
const router = express.Router();
const AttendanceController = require('../controllers/attendanceController');
const authMiddleware = require('../middleware/authMiddleware');

// Log attendance: Team Lead or system automated checks
router.post('/mark', authMiddleware(['HR', 'TEAM_LEAD']), AttendanceController.markAttendance);
// View logs: HR and Team Lead
router.get('/', authMiddleware(['HR', 'TEAM_LEAD']), AttendanceController.getAttendance);
// View individual logs
router.get('/employee/:employeeId', authMiddleware(['HR', 'TEAM_LEAD']), AttendanceController.getEmployeeAttendance);

module.exports = router;

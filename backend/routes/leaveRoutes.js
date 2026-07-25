const express = require('express');
const router = express.Router();
const LeaveController = require('../controllers/leaveController');
const authMiddleware = require('../middleware/authMiddleware');

// Apply leave
router.post('/apply', authMiddleware(['HR', 'TEAM_LEAD']), LeaveController.applyLeave);
// View all leave requests: HR and Leads
router.get('/', authMiddleware(['HR', 'TEAM_LEAD']), LeaveController.getAllRequests);
// View employee leave requests
router.get('/employee/:employeeId', authMiddleware(['HR', 'TEAM_LEAD']), LeaveController.getEmployeeRequests);
// Approve/Reject leave: HR only
router.put('/:id/status', authMiddleware(['HR']), LeaveController.updateRequestStatus);

module.exports = router;

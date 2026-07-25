const LeaveModel = require('../models/leaveModel');

const LeaveController = {
  async applyLeave(req, res) {
    try {
      const { employee_id, type, start_date, end_date, reason } = req.body;

      if (!employee_id || !type || !start_date || !end_date) {
        return res.status(400).json({ error: 'Employee ID, type, start date, and end date are required.' });
      }

      const request = await LeaveModel.create(
        employee_id,
        type,
        start_date,
        end_date,
        reason || ''
      );

      return res.status(201).json({
        message: 'Leave request submitted successfully',
        leave_request: request
      });
    } catch (error) {
      console.error('Apply leave error:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  },

  async getAllRequests(req, res) {
    try {
      const requests = await LeaveModel.getAll();
      return res.status(200).json({ leave_requests: requests });
    } catch (error) {
      console.error('Get all leave requests error:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  },

  async getEmployeeRequests(req, res) {
    try {
      const { employeeId } = req.params;
      const requests = await LeaveModel.findByEmployeeId(employeeId);
      return res.status(200).json({ leave_requests: requests });
    } catch (error) {
      console.error('Get employee leave requests error:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  },

  async updateRequestStatus(req, res) {
    try {
      const { id } = req.params;
      const { status } = req.body;
      const approvedBy = req.user?.name || req.user?.id || 'HR';

      if (!id || !status) {
        return res.status(400).json({ error: 'Request ID and status are required.' });
      }

      await LeaveModel.updateStatus(id, status, approvedBy);
      return res.status(200).json({ message: 'Leave request status updated successfully' });
    } catch (error) {
      console.error('Update leave request status error:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }
};

module.exports = LeaveController;

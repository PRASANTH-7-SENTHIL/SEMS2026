const AttendanceModel = require('../models/attendanceModel');

const AttendanceController = {
  async markAttendance(req, res) {
    try {
      const { employee_id, date, check_in, check_out, working_hours, status } = req.body;

      if (!employee_id || !date || !check_in) {
        return res.status(400).json({ error: 'Employee ID, date, and check-in time are required.' });
      }

      const log = await AttendanceModel.create(
        employee_id,
        date,
        check_in,
        check_out,
        working_hours,
        status || 'PRESENT'
      );

      return res.status(201).json({
        message: 'Attendance logged successfully',
        attendance: log
      });
    } catch (error) {
      console.error('Mark attendance error:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  },

  async getAttendance(req, res) {
    try {
      const logs = await AttendanceModel.getAll();
      return res.status(200).json({ attendance: logs });
    } catch (error) {
      console.error('Get attendance error:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  },

  async getEmployeeAttendance(req, res) {
    try {
      const { employeeId } = req.params;
      const logs = await AttendanceModel.findByEmployeeId(employeeId);
      return res.status(200).json({ attendance: logs });
    } catch (error) {
      console.error('Get employee attendance error:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }
};

module.exports = AttendanceController;

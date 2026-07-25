const TaskModel = require('../models/taskModel');

const TaskController = {
  async createTask(req, res) {
    try {
      const { title, description, assigned_to, deadline } = req.body;

      if (!title || !assigned_to) {
        return res.status(400).json({ error: 'Task title and assignee employee ID are required.' });
      }

      const assignedBy = req.user?.id || 'TL0001'; // Default to Team Lead ID
      const task = await TaskModel.create(
        title,
        description,
        assigned_to,
        assignedBy,
        'PENDING',
        0,
        deadline
      );

      return res.status(201).json({
        message: 'Task assigned successfully',
        task
      });

    } catch (error) {
      console.error('Create task error:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  },

  async getAllTasks(req, res) {
    try {
      const tasks = await TaskModel.getAll();
      return res.status(200).json({ tasks });
    } catch (error) {
      console.error('Get all tasks error:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  },

  async updateTaskStatus(req, res) {
    try {
      const { id } = req.params;
      const { status, progress } = req.body;

      if (!id || !status) {
        return res.status(400).json({ error: 'Task ID and status are required.' });
      }

      await TaskModel.updateStatusAndProgress(id, status, progress || 0);
      return res.status(200).json({ message: 'Task status updated successfully' });
    } catch (error) {
      console.error('Update task status error:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }
};

module.exports = TaskController;

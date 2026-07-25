require('dotenv').config({ path: '.env.local' });
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const db = require('./config/db');

// Import routes
const authRoutes = require('./routes/authRoutes');
const teamRoutes = require('./routes/teamRoutes');
const employeeRoutes = require('./routes/employeeRoutes');
const taskRoutes = require('./routes/taskRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const leaveRoutes = require('./routes/leaveRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const leadRoutes = require('./routes/leadRoutes');
const departmentRoutes = require('./routes/departmentRoutes');
const companyRoutes = require('./routes/companyRoutes');
const announcementRoutes = require('./routes/announcementRoutes');
const deletedLogRoutes = require('./routes/deletedLogRoutes');

const app = express();
const PORT = process.env.BACKEND_PORT || 5000;

// Middleware
app.use(cors({
  origin: true, // Allow requests from any origin or matches headers
  credentials: true
}));
app.use(express.json());
app.use(cookieParser());

// Mount routes
app.use('/api/auth', authRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/teams', teamRoutes);
app.use('/api/team-leads', leadRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/leaves', leaveRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/company', companyRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/deleted-logs', deletedLogRoutes);

// Health Check / Default route
app.get('/', (req, res) => {
  res.json({
    status: 'online',
    message: 'Employee Management System MVC Backend API is running.',
    mode: db.isMock() ? 'Mock Failover Store' : 'Live MySQL Database'
  });
});

// Start DB and Express App
async function startServer() {
  await db.initializeDatabase();
  app.listen(PORT, () => {
    console.log(`Backend server is running on port ${PORT}`);
  });
}

startServer();

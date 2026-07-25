const express = require('express');
const router = express.Router();
const db = require('../config/db');

router.get('/', async (req, res) => {
  try {
    // 1. Get counts
    const empRes = await db.query('SELECT COUNT(*) AS count FROM employees');
    const deptRes = await db.query('SELECT COUNT(*) AS count FROM departments');
    const teamRes = await db.query('SELECT COUNT(*) AS count FROM teams');

    const employee_count = parseInt(empRes.rows[0]?.count || 0, 10);
    const department_count = parseInt(deptRes.rows[0]?.count || 0, 10);
    const team_count = parseInt(teamRes.rows[0]?.count || 0, 10);

    // 2. Fetch departments & teams list
    const deptsRes = await db.query('SELECT id, name, description FROM departments ORDER BY name ASC');
    const teamsRes = await db.query(`
      SELECT t.team_id AS id, t.team_name AS name, t.department AS department_name
      FROM teams t
      ORDER BY t.team_name ASC
    `);

    // 3. Announcements
    const announceRes = await db.query('SELECT * FROM announcements ORDER BY created_at DESC LIMIT 3');
    const announcements = announceRes.rows.map(n => ({
      id: n.id,
      title: n.title || 'Company Notice',
      content: n.content,
      created_at: n.created_at
    }));

    const company = {
      name: 'Innovtrix',
      logo: '',
      about: 'Innovtrix is a next-generation engineering powerhouse creating state-of-the-art WebGPU, cloud-native backend infrastructures, and corporate enterprise telemetry solutions.',
      mission: 'To empower organizations with robust software architecture, secure role-based controls, and seamless data telemetry.',
      vision: 'Leading the future of digital-first enterprise management systems with security, stability, and speed.',
      statistics: {
        employee_count,
        department_count,
        team_count,
        project_count: 12,
        performance_overview: 92
      }
    };

    const careers = [
      { id: 1, title: 'Senior Frontend Developer (React/WebGPU)', department: 'Engineering', location: 'Remote / Hybrid' },
      { id: 2, title: 'Backend Software Architect (Node.js/Postgres)', department: 'Engineering', location: 'Remote' },
      { id: 3, title: 'Technical Recruiter', department: 'Human Resources', location: 'New York Office' }
    ];

    const contact = {
      email: 'prasanthsenthilkumar09@gmail.com',
      phone: '7200608333',
      address: 'salem,tamilnadu'
    };

    return res.status(200).json({
      company,
      departments: deptsRes.rows,
      teams: teamsRes.rows,
      announcements,
      careers,
      contact
    });
  } catch (error) {
    console.error('Company API error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

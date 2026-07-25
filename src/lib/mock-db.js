import bcrypt from 'bcryptjs';

// In-Memory Database store
let company_info = [
  {
    id: 1,
    name: 'Innovtrix',
    logo: 'https://i.postimg.cc/XYwvXN8D/img-4.png',
    about: 'Innovtrix is a leading pioneer in next-generation artificial intelligence and workspace orchestration solutions. We craft powerful employee experiences and business intelligence solutions that drive performance and synergy.',
    mission: 'To build intelligent, collaborative workspace technology that helps employees thrive and organizations scale.',
    vision: 'To empower every organization globally with data-driven insights and AI-powered operational synergy.',
    statistics: {
      employee_count: 3,
      project_count: 12,
      performance_overview: 94,
      department_count: 2,
      team_count: 1
    }
  }
];

let users = [];
let employees = [];
let departments = [
  { id: 1, name: 'Engineering', description: 'Software engineering, QA, and product delivery departments.' },
  { id: 2, name: 'Human Resources', description: 'Talent acquisition, employee welfare, and operations.' }
];
let teams = [
  { id: 1, name: 'Frontend Team', department_id: 1, lead_id: 'tl-user-uuid', status: 'Active' }
];
let tasks = [
  {
    id: 1,
    title: 'Deploy SEMS Landing Shader',
    description: 'Integrate the Three.js WebGPU displacement shader onto the core dashboard entry route.',
    assigned_to: 2, // John Doe's employee id
    assigned_by: 'tl-user-uuid',
    status: 'IN_PROGRESS',
    progress: 60,
    deadline: '2026-07-25',
    created_at: new Date(),
    updated_at: new Date()
  }
];
let task_comments = [];
let task_files = [];
let leaves = [];
let attendance = [];
let announcements = [
  {
    id: 1,
    title: 'Welcome to SEMS System!',
    content: 'We have officially deployed the new Smart Employee Management System (SEMS) for Innovtrix employees. Please update your profile picture and check out the dashboard features.',
    created_by: 'hr-user-uuid',
    target_role: 'ALL',
    created_at: new Date()
  }
];
let notifications = [];
let chat_messages = [];

// Initialize seed data inside mock arrays
async function initializeMockStore() {
  // Passwords
  const hrPass1 = await bcrypt.hash('@hr10000', 10);
  const hrPass2 = await bcrypt.hash('@hr20000', 10);
  const hrPass3 = await bcrypt.hash('@hr30000', 10);
  const hrPass4 = await bcrypt.hash('@hr40000', 10);
  const hrPass5 = await bcrypt.hash('@hr50000', 10);
  const tlPass = await bcrypt.hash('@tl10000', 10);
  const empPass = await bcrypt.hash('@emp10000', 10);

  users = [
    { id: 'hr1-uuid', email: 'hr1@gmail.com', password_hash: hrPass1, role: 'HR', created_at: new Date() },
    { id: 'hr2-uuid', email: 'hr2@gamil.com', password_hash: hrPass2, role: 'HR', created_at: new Date() },
    { id: 'hr3-uuid', email: 'hr3@gmail.com', password_hash: hrPass3, role: 'HR', created_at: new Date() },
    { id: 'hr4-uuid', email: 'hr4@gmail.com', password_hash: hrPass4, role: 'HR', created_at: new Date() },
    { id: 'hr5-uuid', email: 'hr5@gmail.com', password_hash: hrPass5, role: 'HR', created_at: new Date() },
    { id: 'tl-user-uuid', email: 'frontend.lead@innovtrix.com', password_hash: tlPass, role: 'LEAD', created_at: new Date() },
    { id: 'emp-user-uuid', email: 'employee1@innovtrix.com', password_hash: empPass, role: 'EMPLOYEE', created_at: new Date() }
  ];

  employees = [
    { id: 1, user_id: 'tl-user-uuid', emp_id: 'TL0001', first_name: 'Alex', last_name: 'Riviera', designation: 'Frontend Team Lead', department_id: 1, team_id: 1, leave_balance: 24, profile_pic: null },
    { id: 2, user_id: 'emp-user-uuid', emp_id: 'EMP0001', first_name: 'John', last_name: 'Doe', designation: 'Frontend Engineer', department_id: 1, team_id: 1, leave_balance: 24, profile_pic: null }
  ];

  // Seed employees for HRs too
  let hrId = 10;
  users.slice(0, 5).forEach((u, i) => {
    employees.push({
      id: hrId + i,
      user_id: u.id,
      emp_id: `HR000${i+1}`,
      first_name: ['Sarah', 'David', 'Emma', 'James', 'Olivia'][i],
      last_name: ['Jenkins', 'Miller', 'Watson', 'Smith', 'Brown'][i],
      designation: 'HR Manager',
      department_id: 2,
      team_id: null,
      leave_balance: 24,
      profile_pic: null
    });
  });
}

initializeMockStore().catch(console.error);

export async function executeMockQuery(text, params = []) {
  const queryStr = text.toLowerCase().trim();

  // 1. SELECT * FROM company_info
  if (queryStr.includes('select') && queryStr.includes('company_info')) {
    return { rows: company_info, rowCount: company_info.length };
  }

  // 2. SELECT * FROM users WHERE email = $1
  if (queryStr.includes('select') && queryStr.includes('from users') && queryStr.includes('email =')) {
    const email = params[0].toLowerCase();
    const match = users.filter(u => u.email.toLowerCase() === email);
    return { rows: match, rowCount: match.length };
  }

  // 3. SELECT * FROM users WHERE id = $1
  if (queryStr.includes('select') && queryStr.includes('from users') && queryStr.includes('id =')) {
    const id = params[0];
    const match = users.filter(u => u.id === id);
    return { rows: match, rowCount: match.length };
  }

  // 4. SELECT * FROM employees JOIN users ... WHERE user_id = $1
  if (queryStr.includes('select') && queryStr.includes('from employees') && queryStr.includes('user_id =')) {
    const userId = params[0];
    const match = employees.filter(e => e.user_id === userId).map(emp => {
      const dept = departments.find(d => d.id === emp.department_id);
      const team = teams.find(t => t.id === emp.team_id);
      return {
        ...emp,
        department_name: dept ? dept.name : 'N/A',
        team_name: team ? team.name : 'N/A'
      };
    });
    return { rows: match, rowCount: match.length };
  }

  // 5. SELECT * FROM departments
  if (queryStr.includes('select') && queryStr.includes('from departments')) {
    return { rows: departments, rowCount: departments.length };
  }

  // 6. SELECT COUNT(*) FROM employees
  if (queryStr.includes('select count(*)') && queryStr.includes('from employees')) {
    // If filtering by department
    if (queryStr.includes('department_id =')) {
      const dId = parseInt(params[0], 10);
      const count = employees.filter(e => e.department_id === dId).length;
      return { rows: [{ count: count.toString() }] };
    }
    // If filtering by team
    if (queryStr.includes('team_id =')) {
      const tId = parseInt(params[0], 10);
      const count = employees.filter(e => e.team_id === tId).length;
      return { rows: [{ count: count.toString() }] };
    }
    return { rows: [{ count: employees.length.toString() }] };
  }

  // 7. SELECT COUNT(*) FROM teams
  if (queryStr.includes('select count(*)') && queryStr.includes('from teams')) {
    if (queryStr.includes('department_id =')) {
      const dId = parseInt(params[0], 10);
      const count = teams.filter(t => t.department_id === dId).length;
      return { rows: [{ count: count.toString() }] };
    }
    return { rows: [{ count: teams.length.toString() }] };
  }

  // 8. SELECT * FROM teams
  if (queryStr.includes('select') && queryStr.includes('from teams')) {
    const list = teams.map(t => {
      const dept = departments.find(d => d.id === t.department_id);
      const lead = employees.find(e => e.user_id === t.lead_id);
      return {
        ...t,
        department_name: dept ? dept.name : 'N/A',
        lead_first_name: lead ? lead.first_name : '',
        lead_last_name: lead ? lead.last_name : '',
        lead_emp_id: lead ? lead.emp_id : ''
      };
    });
    return { rows: list, rowCount: list.length };
  }

  // 9. SELECT * FROM employees
  if (queryStr.includes('select') && queryStr.includes('from employees') && queryStr.includes('role = \'lead\'')) {
    const leadUsers = users.filter(u => u.role === 'LEAD').map(u => u.id);
    const leads = employees.filter(e => leadUsers.includes(e.user_id)).map(emp => {
      const u = users.find(usr => usr.id === emp.user_id);
      const t = teams.find(team => team.lead_id === emp.user_id);
      return {
        ...emp,
        email: u ? u.email : '',
        team_name: t ? t.name : '',
        team_id: t ? t.id : null
      };
    });
    return { rows: leads, rowCount: leads.length };
  }

  // 10. Fetch general employees list
  if (queryStr.includes('select') && queryStr.includes('from employees')) {
    let list = employees.map(emp => {
      const u = users.find(usr => usr.id === emp.user_id);
      const d = departments.find(dept => dept.id === emp.department_id);
      const t = teams.find(team => team.id === emp.team_id);
      return {
        ...emp,
        email: u ? u.email : '',
        department_name: d ? d.name : 'N/A',
        team_name: t ? t.name : 'N/A'
      };
    });
    // Filter by team if requested
    if (queryStr.includes('team_id =')) {
      const tId = parseInt(params[0], 10);
      list = list.filter(e => e.team_id === tId);
    }
    return { rows: list, rowCount: list.length };
  }

  // 11. INSERT INTO departments
  if (queryStr.includes('insert into departments')) {
    const id = departments.length + 1;
    const newDept = { id, name: params[0], description: params[1] || '' };
    departments.push(newDept);
    return { rows: [newDept], rowCount: 1 };
  }

  // 12. UPDATE departments
  if (queryStr.includes('update departments')) {
    const id = parseInt(params[2], 10);
    const dept = departments.find(d => d.id === id);
    if (dept) {
      dept.name = params[0];
      dept.description = params[1];
    }
    return { rows: [dept], rowCount: 1 };
  }

  // 13. DELETE FROM departments
  if (queryStr.includes('delete from departments')) {
    const id = parseInt(params[0], 10);
    const index = departments.findIndex(d => d.id === id);
    if (index !== -1) {
      const deleted = departments.splice(index, 1);
      return { rows: deleted, rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  }

  // 14. INSERT INTO teams
  if (queryStr.includes('insert into teams')) {
    const id = teams.length + 1;
    const newTeam = { id, name: params[0], department_id: parseInt(params[1], 10), lead_id: params[2] || null, status: params[3] || 'Active' };
    teams.push(newTeam);
    return { rows: [newTeam], rowCount: 1 };
  }

  // 15. UPDATE teams
  if (queryStr.includes('update teams')) {
    const id = parseInt(params[4] !== undefined ? params[4] : params[3], 10);
    const team = teams.find(t => t.id === id);
    if (team) {
      team.name = params[0];
      team.department_id = parseInt(params[1], 10);
      team.lead_id = params[2] || null;
      if (params[4] !== undefined) {
        team.status = params[3] || 'Active';
      }
    }
    return { rows: [team], rowCount: 1 };
  }

  // 16. DELETE FROM teams
  if (queryStr.includes('delete from teams')) {
    const id = parseInt(params[0], 10);
    const index = teams.findIndex(t => t.id === id);
    if (index !== -1) {
      const deleted = teams.splice(index, 1);
      return { rows: deleted, rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  }

  // 17. INSERT INTO users
  if (queryStr.includes('insert into users')) {
    const id = `user-${Date.now()}`;
    const newUser = { id, email: params[0], password_hash: params[1], role: params[2] || 'EMPLOYEE', created_at: new Date() };
    users.push(newUser);
    return { rows: [newUser], rowCount: 1 };
  }

  // 18. INSERT INTO employees
  if (queryStr.includes('insert into employees')) {
    const id = employees.length + 1;
    const newEmp = {
      id,
      user_id: params[0],
      emp_id: params[1],
      first_name: params[2],
      last_name: params[3],
      designation: params[4] || 'Software Engineer',
      department_id: params[5] ? parseInt(params[5], 10) : null,
      team_id: params[6] ? parseInt(params[6], 10) : null,
      leave_balance: params[7] !== undefined ? parseInt(params[7], 10) : 24,
      profile_pic: null
    };
    employees.push(newEmp);
    return { rows: [newEmp], rowCount: 1 };
  }

  // 19. SELECT FROM announcements
  if (queryStr.includes('select') && queryStr.includes('from announcements')) {
    return { rows: announcements, rowCount: announcements.length };
  }

  // 20. INSERT INTO announcements
  if (queryStr.includes('insert into announcements')) {
    const id = announcements.length + 1;
    const newAnn = {
      id,
      title: params[0],
      content: params[1],
      image_url: params[2] || null,
      created_by: params[3],
      target_role: params[4] || 'ALL',
      created_at: new Date()
    };
    announcements.push(newAnn);
    return { rows: [newAnn], rowCount: 1 };
  }

  // 21. SELECT FROM attendance
  if (queryStr.includes('select') && queryStr.includes('from attendance')) {
    let list = attendance.map(att => {
      const emp = employees.find(e => e.id === att.employee_id);
      return {
        ...att,
        first_name: emp ? emp.first_name : '',
        last_name: emp ? emp.last_name : '',
        emp_id: emp ? emp.emp_id : ''
      };
    });
    if (queryStr.includes('employee_id =')) {
      const empId = parseInt(params[0], 10);
      list = list.filter(a => a.employee_id === empId);
    }
    return { rows: list, rowCount: list.length };
  }

  // 22. INSERT INTO attendance
  if (queryStr.includes('insert into attendance')) {
    const id = attendance.length + 1;
    const newAtt = {
      id,
      employee_id: parseInt(params[0], 10),
      date: new Date(params[1]),
      check_in: new Date(),
      check_out: null,
      working_hours: null,
      status: params[2] || 'PRESENT'
    };
    attendance.push(newAtt);
    return { rows: [newAtt], rowCount: 1 };
  }

  // 23. UPDATE attendance check_out
  if (queryStr.includes('update attendance') && queryStr.includes('check_out =')) {
    const id = parseInt(params[1], 10);
    const log = attendance.find(a => a.id === id);
    if (log) {
      log.check_out = new Date();
      log.working_hours = parseFloat(params[0]);
    }
    return { rows: [log], rowCount: 1 };
  }

  // 24. SELECT FROM tasks
  if (queryStr.includes('select') && queryStr.includes('from tasks')) {
    let list = tasks.map(t => {
      const emp = employees.find(e => e.id === t.assigned_to);
      const u = users.find(usr => usr.id === t.assigned_by);
      return {
        ...t,
        assignee_first_name: emp ? emp.first_name : '',
        assignee_last_name: emp ? emp.last_name : '',
        assignee_emp_id: emp ? emp.emp_id : '',
        assigner_email: u ? u.email : ''
      };
    });
    
    if (queryStr.includes('assigned_to =')) {
      const empId = parseInt(params[0], 10);
      list = list.filter(t => t.assigned_to === empId);
    }
    return { rows: list, rowCount: list.length };
  }

  // 25. INSERT INTO tasks
  if (queryStr.includes('insert into tasks')) {
    const id = tasks.length + 1;
    const newTask = {
      id,
      title: params[0],
      description: params[1] || '',
      assigned_to: parseInt(params[2], 10),
      assigned_by: params[3],
      status: params[4] || 'PENDING',
      progress: parseInt(params[5] || 0, 10),
      deadline: params[6],
      created_at: new Date(),
      updated_at: new Date()
    };
    tasks.push(newTask);
    return { rows: [newTask], rowCount: 1 };
  }

  // 26. UPDATE tasks
  if (queryStr.includes('update tasks')) {
    // Determine mapping index based on SQL structure
    const id = parseInt(params[params.length - 1], 10);
    const task = tasks.find(t => t.id === id);
    if (task) {
      if (params[3] !== undefined) task.status = params[3];
      if (params[4] !== undefined) task.progress = parseInt(params[4], 10);
      task.updated_at = new Date();
    }
    return { rows: [task], rowCount: 1 };
  }

  // 27. SELECT FROM leaves
  if (queryStr.includes('select') && queryStr.includes('from leaves')) {
    let list = leaves.map(l => {
      const emp = employees.find(e => e.id === l.employee_id);
      return {
        ...l,
        first_name: emp ? emp.first_name : '',
        last_name: emp ? emp.last_name : '',
        emp_id: emp ? emp.emp_id : '',
        leave_balance: emp ? emp.leave_balance : 24
      };
    });
    if (queryStr.includes('employee_id =')) {
      const empId = parseInt(params[0], 10);
      list = list.filter(l => l.employee_id === empId);
    }
    return { rows: list, rowCount: list.length };
  }

  // 28. INSERT INTO leaves
  if (queryStr.includes('insert into leaves')) {
    const id = leaves.length + 1;
    const newLeave = {
      id,
      employee_id: parseInt(params[0], 10),
      type: params[1],
      start_date: params[2],
      end_date: params[3],
      reason: params[4] || '',
      status: 'PENDING',
      approved_by: null,
      created_at: new Date()
    };
    leaves.push(newLeave);
    return { rows: [newLeave], rowCount: 1 };
  }

  // 29. UPDATE leaves status
  if (queryStr.includes('update leaves') && queryStr.includes('status =')) {
    const id = parseInt(params[2], 10);
    const leave = leaves.find(l => l.id === id);
    if (leave) {
      leave.status = params[0];
      leave.approved_by = params[1];
    }
    
    // Also deduct leave balance if APPROVED
    if (params[0] === 'APPROVED' && leave) {
      const emp = employees.find(e => e.id === leave.employee_id);
      if (emp) {
        const start = new Date(leave.start_date);
        const end = new Date(leave.end_date);
        const duration = Math.ceil((end.getTime() - start.getTime()) / (1000 * 3600 * 24)) + 1;
        emp.leave_balance = Math.max(0, emp.leave_balance - duration);
      }
    }
    
    return { rows: [leave], rowCount: 1 };
  }

  // 30. SELECT FROM chat_messages
  if (queryStr.includes('select') && queryStr.includes('from chat_messages')) {
    const list = chat_messages.map(c => {
      const u = users.find(usr => usr.id === c.sender_id);
      const emp = employees.find(e => e.user_id === c.sender_id);
      return {
        ...c,
        first_name: emp ? emp.first_name : '',
        last_name: emp ? emp.last_name : '',
        profile_pic: emp ? emp.profile_pic : null,
        role: u ? u.role : 'EMPLOYEE',
        email: u ? u.email : ''
      };
    });
    return { rows: list, rowCount: list.length };
  }

  // 31. INSERT INTO chat_messages
  if (queryStr.includes('insert into chat_messages')) {
    const id = chat_messages.length + 1;
    const newMsg = {
      id,
      sender_id: params[0],
      team_id: parseInt(params[1], 10),
      message: params[2],
      created_at: new Date()
    };
    chat_messages.push(newMsg);
    return { rows: [newMsg], rowCount: 1 };
  }

  // 32. SELECT FROM notifications
  if (queryStr.includes('select') && queryStr.includes('from notifications')) {
    const list = notifications.filter(n => n.user_id === params[0]);
    return { rows: list, rowCount: list.length };
  }

  // 33. INSERT INTO notifications
  if (queryStr.includes('insert into notifications')) {
    const id = notifications.length + 1;
    const newNotif = {
      id,
      user_id: params[0],
      title: params[1],
      message: params[2],
      type: params[3] || 'SYSTEM',
      link: params[4] || null,
      is_read: false,
      created_at: new Date()
    };
    notifications.push(newNotif);
    return { rows: [newNotif], rowCount: 1 };
  }

  // 34. UPDATE notifications SET is_read = TRUE
  if (queryStr.includes('update notifications') && queryStr.includes('is_read = true')) {
    notifications.forEach(n => {
      if (n.user_id === params[0]) n.is_read = true;
    });
    return { rows: [], rowCount: 0 };
  }

  // 35. UPDATE employees profile_pic
  if (queryStr.includes('update employees') && queryStr.includes('profile_pic =')) {
    const userId = params[1];
    const emp = employees.find(e => e.user_id === userId);
    if (emp) {
      emp.profile_pic = params[0];
    }
    return { rows: [emp], rowCount: 1 };
  }

  // Default empty return for unhandled queries
  return { rows: [], rowCount: 0 };
}

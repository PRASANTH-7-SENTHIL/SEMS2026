import bcrypt from 'bcryptjs';

export async function initializeDatabase(pool) {
  console.log('Checking database tables...');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Company Info Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS company_info (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        logo TEXT,
        about TEXT,
        mission TEXT,
        vision TEXT,
        statistics JSONB
      )
    `);

    // 2. Users Table (Auth table)
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role VARCHAR(50) NOT NULL CHECK (role IN ('HR', 'LEAD', 'TEAM_LEAD', 'EMPLOYEE')),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Ensure constraint updates for existing installations
    await client.query(`
      ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
    `);
    await client.query(`
      ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('HR', 'LEAD', 'TEAM_LEAD', 'EMPLOYEE'));
    `);

    // 3. Departments Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS departments (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) UNIQUE NOT NULL,
        description TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 4. Teams Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS teams (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        department_id INT REFERENCES departments(id) ON DELETE CASCADE,
        lead_id UUID REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Ensure status column exists for existing installations
    await client.query(`
      ALTER TABLE teams ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'Active';
    `);

    // 5. Employees Table (Detailed profile for Leads & Employees)
    await client.query(`
      CREATE TABLE IF NOT EXISTS employees (
        id SERIAL PRIMARY KEY,
        user_id UUID UNIQUE REFERENCES users(id) ON DELETE CASCADE,
        emp_id VARCHAR(50) UNIQUE NOT NULL, -- e.g. TL0001, EMP0001
        first_name VARCHAR(100) NOT NULL,
        last_name VARCHAR(100) NOT NULL,
        phone VARCHAR(50),
        designation VARCHAR(150),
        department_id INT REFERENCES departments(id) ON DELETE SET NULL,
        team_id INT REFERENCES teams(id) ON DELETE SET NULL,
        profile_pic TEXT,
        leave_balance INT DEFAULT 24,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 6. Attendance Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS attendance (
        id SERIAL PRIMARY KEY,
        employee_id INT REFERENCES employees(id) ON DELETE CASCADE,
        date DATE NOT NULL,
        check_in TIMESTAMP NOT NULL,
        check_out TIMESTAMP,
        working_hours DECIMAL(5,2),
        status VARCHAR(50) NOT NULL DEFAULT 'PRESENT',
        CONSTRAINT unique_emp_date UNIQUE (employee_id, date)
      )
    `);

    // 7. Tasks Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS tasks (
        id SERIAL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        description TEXT,
        assigned_to INT REFERENCES employees(id) ON DELETE CASCADE,
        assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
        status VARCHAR(50) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'IN_PROGRESS', 'REVIEW', 'REVISION', 'COMPLETED')),
        progress INT DEFAULT 0,
        deadline DATE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 8. Task Files Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS task_files (
        id SERIAL PRIMARY KEY,
        task_id INT REFERENCES tasks(id) ON DELETE CASCADE,
        file_url TEXT NOT NULL,
        file_name VARCHAR(255) NOT NULL,
        uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 9. Task Comments Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS task_comments (
        id SERIAL PRIMARY KEY,
        task_id INT REFERENCES tasks(id) ON DELETE CASCADE,
        user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        comment TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 10. Leaves Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS leaves (
        id SERIAL PRIMARY KEY,
        employee_id INT REFERENCES employees(id) ON DELETE CASCADE,
        type VARCHAR(100) NOT NULL,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        reason TEXT,
        status VARCHAR(50) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
        approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 11. Meetings Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS meetings (
        id SERIAL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        description TEXT,
        date_time TIMESTAMP NOT NULL,
        team_id INT REFERENCES teams(id) ON DELETE CASCADE,
        created_by UUID REFERENCES users(id) ON DELETE CASCADE,
        duration_minutes INT DEFAULT 30,
        join_url TEXT
      )
    `);

    // 12. Announcements Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS announcements (
        id SERIAL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        content TEXT NOT NULL,
        image_url TEXT,
        created_by UUID REFERENCES users(id) ON DELETE SET NULL,
        target_role VARCHAR(50) NOT NULL DEFAULT 'ALL', -- ALL, LEAD, EMPLOYEE
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 13. Notifications Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id SERIAL PRIMARY KEY,
        user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        title VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        is_read BOOLEAN DEFAULT FALSE,
        type VARCHAR(100),
        link VARCHAR(255),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 14. Chat Messages Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS chat_messages (
        id SERIAL PRIMARY KEY,
        sender_id UUID REFERENCES users(id) ON DELETE CASCADE,
        team_id INT REFERENCES teams(id) ON DELETE CASCADE,
        message TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 15. Rewards Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS rewards (
        id SERIAL PRIMARY KEY,
        type VARCHAR(100) NOT NULL, -- BEST_EMPLOYEE, BEST_TEAM, HIGH_ATTENDANCE, HIGH_PRODUCTIVITY
        recipient_id VARCHAR(255) NOT NULL, -- Can be User UUID or Team ID (as string)
        recipient_name VARCHAR(255) NOT NULL,
        award_date DATE NOT NULL,
        badge_url TEXT,
        certificate_url TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // COMMIT structure
    await client.query('COMMIT');
    console.log('Database tables verified/created successfully.');

    // Seed Initial Data if empty
    const compCheck = await client.query('SELECT COUNT(*) FROM company_info');
    if (parseInt(compCheck.rows[0].count, 10) === 0) {
      console.log('Seeding initial data...');
      await client.query('BEGIN');

      // Seed Company Info
      await client.query(`
        INSERT INTO company_info (name, logo, about, mission, vision, statistics)
        VALUES (
          'Innovtrix',
          'https://i.postimg.cc/XYwvXN8D/img-4.png',
          'Innovtrix is a leading pioneer in next-generation artificial intelligence and workspace orchestration solutions. We craft powerful employee experiences and business intelligence solutions that drive performance and synergy.',
          'To build intelligent, collaborative workspace technology that helps employees thrive and organizations scale.',
          'To empower every organization globally with data-driven insights and AI-powered operational synergy.',
          '{"employee_count": 48, "project_count": 14, "performance_overview": 94}'::jsonb
        )
      `);

      // Seed 5 Default HR Users
      const hrsToSeed = [
        { emp_id: 'HR0001', email: 'hr1@gmail.com', password: '@hr10000', first_name: 'Sarah', last_name: 'Jenkins' },
        { emp_id: 'HR0002', email: 'hr2@gamil.com', password: '@hr20000', first_name: 'David', last_name: 'Miller' },
        { emp_id: 'HR0003', email: 'hr3@gmail.com', password: '@hr30000', first_name: 'Emma', last_name: 'Watson' },
        { emp_id: 'HR0004', email: 'hr4@gmail.com', password: '@hr40000', first_name: 'James', last_name: 'Smith' },
        { emp_id: 'HR0005', email: 'hr5@gmail.com', password: '@hr50000', first_name: 'Olivia', last_name: 'Brown' }
      ];

      let firstHrUid = null;
      for (const hr of hrsToSeed) {
        const hash = await bcrypt.hash(hr.password, 10);
        const uRes = await client.query(`
          INSERT INTO users (email, password_hash, role)
          VALUES ($1, $2, 'HR')
          RETURNING id
        `, [hr.email, hash]);
        const hrUid = uRes.rows[0].id;
        if (!firstHrUid) firstHrUid = hrUid;

        await client.query(`
          INSERT INTO employees (user_id, emp_id, first_name, last_name, phone, designation, department_id, team_id)
          VALUES ($1, $2, $3, $4, '+15550100', 'HR Manager', NULL, NULL)
        `, [hrUid, hr.emp_id, hr.first_name, hr.last_name]);
      }

      // Seed Departments
      const depEngRes = await client.query(`
        INSERT INTO departments (name, description)
        VALUES ('Engineering', 'Software engineering, QA, and product delivery departments.')
        RETURNING id
      `);
      const engDepId = depEngRes.rows[0].id;

      await client.query(`
        INSERT INTO departments (name, description)
        VALUES ('Human Resources', 'Talent acquisition, employee welfare, and operations.')
      `);

      // Seed Team Lead User
      const tlHash = await bcrypt.hash('@tl10000', 10);
      const tlUserRes = await client.query(`
        INSERT INTO users (email, password_hash, role)
        VALUES ('frontend.lead@innovtrix.com', $1, 'LEAD')
        RETURNING id
      `, [tlHash]);
      const tlUid = tlUserRes.rows[0].id;

      // Seed Team
      const teamRes = await client.query(`
        INSERT INTO teams (name, department_id, lead_id)
        VALUES ('Frontend Team', $1, $2)
        RETURNING id
      `, [engDepId, tlUid]);
      const frontendTeamId = teamRes.rows[0].id;

      // Seed Team Lead Employee Record
      await client.query(`
        INSERT INTO employees (user_id, emp_id, first_name, last_name, phone, designation, department_id, team_id)
        VALUES ($1, 'TL0001', 'Alex', 'Riviera', '+15550200', 'Frontend Team Lead', $2, $3)
      `, [tlUid, engDepId, frontendTeamId]);

      // Seed Employee User
      const empHash = await bcrypt.hash('@emp10000', 10);
      const empUserRes = await client.query(`
        INSERT INTO users (email, password_hash, role)
        VALUES ('employee1@innovtrix.com', $1, 'EMPLOYEE')
        RETURNING id
      `, [empHash]);
      const empUid = empUserRes.rows[0].id;

      // Seed Employee Record
      await client.query(`
        INSERT INTO employees (user_id, emp_id, first_name, last_name, phone, designation, department_id, team_id, leave_balance)
        VALUES ($1, 'EMP0001', 'John', 'Doe', '+15550300', 'Frontend Engineer', $2, $3, 24)
      `, [empUid, engDepId, frontendTeamId]);

      // Seed Announcements
      await client.query(`
        INSERT INTO announcements (title, content, created_by, target_role)
        VALUES (
          'Welcome to SEMS System!',
          'We have officially deployed the new Smart Employee Management System (SEMS) for Innovtrix employees. Please update your profile picture and check out the dashboard features.',
          $1,
          'ALL'
        )
      `, [firstHrUid]);

      await client.query('COMMIT');
      console.log('Database seeded successfully.');
    }
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error during database initialization/seeding:', err);
  } finally {
    client.release();
  }
}

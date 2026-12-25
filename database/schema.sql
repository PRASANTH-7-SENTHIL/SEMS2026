-- Smart Employee Management System (SEMS) - Production MySQL Schema
-- Strict multi-tenant HR isolation, foreign keys, unique constraints, and sequential ID tracking.

CREATE DATABASE IF NOT EXISTS `sems_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `sems_db`;

-- 1. Permanent HR Accounts (5 fixed tenants seeded via database/seed-hrs.js from .env)
CREATE TABLE IF NOT EXISTS `hr_accounts` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `hr_id` VARCHAR(20) NOT NULL UNIQUE,
  `full_name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(255) NOT NULL UNIQUE,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('HR') NOT NULL DEFAULT 'HR',
  `status` ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Departments (strictly scoped to owning hr_id)
CREATE TABLE IF NOT EXISTS `departments` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `hr_id` VARCHAR(20) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `description` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_dept_hr_name` (`hr_id`, `name`),
  KEY `idx_dept_hr` (`hr_id`),
  CONSTRAINT `fk_dept_hr` FOREIGN KEY (`hr_id`) REFERENCES `hr_accounts`(`hr_id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 3. Teams (strictly scoped to owning hr_id and department)
CREATE TABLE IF NOT EXISTS `teams` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `hr_id` VARCHAR(20) NOT NULL,
  `department_id` INT UNSIGNED NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `description` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_team_hr_name` (`hr_id`, `name`),
  KEY `idx_team_hr` (`hr_id`),
  KEY `idx_team_dept` (`department_id`),
  CONSTRAINT `fk_team_hr` FOREIGN KEY (`hr_id`) REFERENCES `hr_accounts`(`hr_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_team_dept` FOREIGN KEY (`department_id`) REFERENCES `departments`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 4. Team Leads (created ONLY by HR, assigned to a Team under the same hr_id)
CREATE TABLE IF NOT EXISTS `team_leads` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `team_lead_id` VARCHAR(20) NOT NULL UNIQUE,
  `hr_id` VARCHAR(20) NOT NULL,
  `team_id` INT UNSIGNED NOT NULL,
  `full_name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(255) NOT NULL UNIQUE,
  `phone` VARCHAR(30) NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('TEAM_LEAD') NOT NULL DEFAULT 'TEAM_LEAD',
  `status` ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_tl_team` (`team_id`),
  KEY `idx_tl_hr` (`hr_id`),
  CONSTRAINT `fk_tl_hr` FOREIGN KEY (`hr_id`) REFERENCES `hr_accounts`(`hr_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_tl_team` FOREIGN KEY (`team_id`) REFERENCES `teams`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 5. Employees (created ONLY by Team Lead; inherits team_lead_id, team_id, hr_id from authenticated TL)
CREATE TABLE IF NOT EXISTS `employees` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `employee_id` VARCHAR(20) NOT NULL UNIQUE,
  `hr_id` VARCHAR(20) NOT NULL,
  `team_id` INT UNSIGNED NOT NULL,
  `team_lead_id` VARCHAR(20) NOT NULL,
  `first_name` VARCHAR(80) NOT NULL,
  `last_name` VARCHAR(80) NOT NULL DEFAULT '',
  `email` VARCHAR(255) NOT NULL UNIQUE,
  `phone` VARCHAR(30) NULL,
  `designation` VARCHAR(120) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('EMPLOYEE') NOT NULL DEFAULT 'EMPLOYEE',
  `status` ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY `idx_emp_hr` (`hr_id`),
  KEY `idx_emp_team` (`team_id`),
  KEY `idx_emp_tl` (`team_lead_id`),
  CONSTRAINT `fk_emp_hr` FOREIGN KEY (`hr_id`) REFERENCES `hr_accounts`(`hr_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_emp_team` FOREIGN KEY (`team_id`) REFERENCES `teams`(`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_emp_tl` FOREIGN KEY (`team_lead_id`) REFERENCES `team_leads`(`team_lead_id`) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 6. Projects (created by HR and assigned to a Team under the same hr_id)
CREATE TABLE IF NOT EXISTS `projects` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `project_code` VARCHAR(30) NOT NULL UNIQUE,
  `hr_id` VARCHAR(20) NOT NULL,
  `team_id` INT UNSIGNED NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `description` TEXT NULL,
  `priority` ENUM('LOW', 'MEDIUM', 'HIGH', 'CRITICAL') NOT NULL DEFAULT 'MEDIUM',
  `status` ENUM('PLANNED', 'ACTIVE', 'ON_HOLD', 'COMPLETED') NOT NULL DEFAULT 'ACTIVE',
  `deadline` DATE NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY `idx_proj_hr` (`hr_id`),
  KEY `idx_proj_team` (`team_id`),
  CONSTRAINT `fk_proj_hr` FOREIGN KEY (`hr_id`) REFERENCES `hr_accounts`(`hr_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_proj_team` FOREIGN KEY (`team_id`) REFERENCES `teams`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 7. Tasks (broken down from Projects by Team Lead and assigned to Employees in their Team)
CREATE TABLE IF NOT EXISTS `tasks` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `hr_id` VARCHAR(20) NOT NULL,
  `project_id` INT UNSIGNED NOT NULL,
  `team_id` INT UNSIGNED NOT NULL,
  `assigned_by_tl_id` VARCHAR(20) NOT NULL,
  `employee_id` VARCHAR(20) NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `description` TEXT NULL,
  `priority` ENUM('LOW', 'MEDIUM', 'HIGH', 'CRITICAL') NOT NULL DEFAULT 'MEDIUM',
  `status` ENUM('TODO', 'IN_PROGRESS', 'SUBMITTED', 'APPROVED', 'REWORK') NOT NULL DEFAULT 'TODO',
  `progress` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `deadline` DATE NULL,
  `submission_notes` TEXT NULL,
  `submission_url` VARCHAR(500) NULL,
  `submission_public_id` VARCHAR(255) NULL,
  `submitted_at` TIMESTAMP NULL,
  `review_feedback` TEXT NULL,
  `reviewed_at` TIMESTAMP NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY `idx_task_hr` (`hr_id`),
  KEY `idx_task_proj` (`project_id`),
  KEY `idx_task_team` (`team_id`),
  KEY `idx_task_emp` (`employee_id`),
  KEY `idx_task_tl` (`assigned_by_tl_id`),
  CONSTRAINT `fk_task_hr` FOREIGN KEY (`hr_id`) REFERENCES `hr_accounts`(`hr_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_task_proj` FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_task_team` FOREIGN KEY (`team_id`) REFERENCES `teams`(`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_task_tl` FOREIGN KEY (`assigned_by_tl_id`) REFERENCES `team_leads`(`team_lead_id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_task_emp` FOREIGN KEY (`employee_id`) REFERENCES `employees`(`employee_id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 8. Attendance Logs (scoped to employee, team, and hr_id)
CREATE TABLE IF NOT EXISTS `attendance_logs` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `hr_id` VARCHAR(20) NOT NULL,
  `team_id` INT UNSIGNED NOT NULL,
  `employee_id` VARCHAR(20) NOT NULL,
  `work_date` DATE NOT NULL,
  `check_in` TIME NOT NULL,
  `check_out` TIME NULL,
  `working_hours` DECIMAL(5,2) NULL,
  `status` ENUM('PRESENT', 'LATE', 'HALF_DAY', 'ABSENT') NOT NULL DEFAULT 'PRESENT',
  `notes` VARCHAR(255) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_att_emp_date` (`employee_id`, `work_date`),
  KEY `idx_att_hr` (`hr_id`),
  KEY `idx_att_team` (`team_id`),
  CONSTRAINT `fk_att_hr` FOREIGN KEY (`hr_id`) REFERENCES `hr_accounts`(`hr_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_att_team` FOREIGN KEY (`team_id`) REFERENCES `teams`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_att_emp` FOREIGN KEY (`employee_id`) REFERENCES `employees`(`employee_id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 9. Leave Requests (submitted by Employee, reviewed by Team Lead/HR within same tenant)
CREATE TABLE IF NOT EXISTS `leave_requests` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `hr_id` VARCHAR(20) NOT NULL,
  `team_id` INT UNSIGNED NOT NULL,
  `employee_id` VARCHAR(20) NOT NULL,
  `leave_type` ENUM('CASUAL', 'SICK', 'ANNUAL', 'UNPAID', 'OTHER') NOT NULL,
  `start_date` DATE NOT NULL,
  `end_date` DATE NOT NULL,
  `reason` TEXT NOT NULL,
  `status` ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
  `reviewed_by` VARCHAR(20) NULL,
  `reviewer_role` ENUM('HR', 'TEAM_LEAD') NULL,
  `review_comment` TEXT NULL,
  `reviewed_at` TIMESTAMP NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY `idx_leave_hr` (`hr_id`),
  KEY `idx_leave_team` (`team_id`),
  KEY `idx_leave_emp` (`employee_id`),
  CONSTRAINT `fk_leave_hr` FOREIGN KEY (`hr_id`) REFERENCES `hr_accounts`(`hr_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_leave_team` FOREIGN KEY (`team_id`) REFERENCES `teams`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_leave_emp` FOREIGN KEY (`employee_id`) REFERENCES `employees`(`employee_id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 10. Notifications (strictly targeted to a recipient user inside hr_id)
CREATE TABLE IF NOT EXISTS `notifications` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `hr_id` VARCHAR(20) NOT NULL,
  `recipient_role` ENUM('HR', 'TEAM_LEAD', 'EMPLOYEE') NOT NULL,
  `recipient_id` VARCHAR(20) NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `message` TEXT NOT NULL,
  `category` ENUM('PROJECT', 'TASK', 'LEAVE', 'ATTENDANCE', 'ACCOUNT', 'SYSTEM') NOT NULL DEFAULT 'SYSTEM',
  `is_read` BOOLEAN NOT NULL DEFAULT FALSE,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_notif_recipient` (`hr_id`, `recipient_role`, `recipient_id`, `is_read`),
  CONSTRAINT `fk_notif_hr` FOREIGN KEY (`hr_id`) REFERENCES `hr_accounts`(`hr_id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Atomic sequence counters for transaction-safe ID generation (TL0001, EMP0001, PRJ0001)
CREATE TABLE IF NOT EXISTS `id_sequences` (
  `name` VARCHAR(30) PRIMARY KEY,
  `current_value` INT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB;

INSERT IGNORE INTO `id_sequences` (`name`, `current_value`) VALUES
  ('team_lead', 0),
  ('employee', 0),
  ('project', 0);

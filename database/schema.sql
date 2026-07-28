-- Smart Employee Management System (SEMS 2026) Database Schema
CREATE DATABASE IF NOT EXISTS `employee_management_system`;
USE `employee_management_system`;

-- 1. HR Users Table
CREATE TABLE IF NOT EXISTS `hr_users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `hr_id` VARCHAR(50) UNIQUE NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `email` VARCHAR(255) UNIQUE NOT NULL,
  `password` VARCHAR(255) NOT NULL,
  `role` VARCHAR(50) DEFAULT 'HR',
  `status` VARCHAR(20) DEFAULT 'Active',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 2. Departments Table
CREATE TABLE IF NOT EXISTS `departments` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL,
  `description` TEXT,
  `created_by_hr` VARCHAR(100) DEFAULT 'hr1@gmail.com',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Teams Table
CREATE TABLE IF NOT EXISTS `teams` (
  `team_id` INT AUTO_INCREMENT PRIMARY KEY,
  `team_name` VARCHAR(255) NOT NULL,
  `department` VARCHAR(100) NOT NULL,
  `description` TEXT,
  `created_by_hr` VARCHAR(100) DEFAULT 'hr1@gmail.com',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Team Leads Table
CREATE TABLE IF NOT EXISTS `team_leads` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `team_lead_id` VARCHAR(50) UNIQUE NOT NULL,
  `team_name` VARCHAR(255) NOT NULL,
  `full_name` VARCHAR(100) NOT NULL,
  `email` VARCHAR(255) UNIQUE NOT NULL,
  `phone` VARCHAR(20),
  `login_id` VARCHAR(255) UNIQUE NOT NULL,
  `password` VARCHAR(255) NOT NULL,
  `role` VARCHAR(50) DEFAULT 'TEAM_LEAD',
  `status` VARCHAR(20) DEFAULT 'Active',
  `created_by_hr` VARCHAR(100) DEFAULT 'hr1@gmail.com',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. Employees Table
CREATE TABLE IF NOT EXISTS `employees` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `emp_id` VARCHAR(50) UNIQUE NOT NULL,
  `first_name` VARCHAR(50) NOT NULL,
  `last_name` VARCHAR(50),
  `email` VARCHAR(255) UNIQUE NOT NULL,
  `phone` VARCHAR(20),
  `designation` VARCHAR(100) NOT NULL,
  `department` VARCHAR(100) NOT NULL,
  `team_name` VARCHAR(255),
  `created_by_lead` VARCHAR(100),
  `status` VARCHAR(20) DEFAULT 'Active',
  `password` VARCHAR(255) NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 6. Tasks Table
CREATE TABLE IF NOT EXISTS `tasks` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `title` VARCHAR(255) NOT NULL,
  `description` TEXT,
  `assigned_to` VARCHAR(50) NOT NULL,
  `assigned_by` VARCHAR(50) NOT NULL,
  `deadline` DATE,
  `priority` VARCHAR(20) DEFAULT 'MEDIUM',
  `status` VARCHAR(50) DEFAULT 'PENDING',
  `progress` INT DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 7. Attendance Table
CREATE TABLE IF NOT EXISTS `attendance` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `employee_id` VARCHAR(50) NOT NULL,
  `date` DATE NOT NULL,
  `check_in` TIME NOT NULL,
  `check_out` TIME,
  `working_hours` FLOAT,
  `status` VARCHAR(50) DEFAULT 'PRESENT',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 8. Leave Requests Table
CREATE TABLE IF NOT EXISTS `leave_requests` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `employee_id` VARCHAR(50) NOT NULL,
  `type` VARCHAR(50) NOT NULL,
  `start_date` DATE NOT NULL,
  `end_date` DATE NOT NULL,
  `reason` TEXT,
  `status` VARCHAR(50) DEFAULT 'PENDING',
  `approved_by` VARCHAR(50),
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 9. Notifications Table
CREATE TABLE IF NOT EXISTS `notifications` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` VARCHAR(100) NOT NULL,
  `message` TEXT NOT NULL,
  `is_read` BOOLEAN DEFAULT FALSE,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 10. Announcements Table
CREATE TABLE IF NOT EXISTS `announcements` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `title` VARCHAR(255) NOT NULL,
  `content` TEXT NOT NULL,
  `image_url` VARCHAR(255),
  `created_by` VARCHAR(50),
  `target_role` VARCHAR(50) DEFAULT 'ALL',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 11. Deleted Logs Table
CREATE TABLE IF NOT EXISTS `deleted_logs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `item_type` VARCHAR(50) NOT NULL,
  `deleted_id` VARCHAR(100) NOT NULL,
  `name` VARCHAR(255),
  `deleted_by` VARCHAR(100) DEFAULT 'HR Admin',
  `reason` TEXT,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

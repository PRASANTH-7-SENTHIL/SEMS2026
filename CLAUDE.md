# Claude Configuration - Innovtrix SEMS (Software Engineering Management System)

## Mission
Build a comprehensive enterprise HRIS/HRMS system for [Innovtrix](https://innovtrix.com), enabling seamless employee management, leave processing, payroll, expense tracking, performance reviews, and stakeholder collaboration.

## User Roles
- **Super Admin (HR):** Full system access, can promote/demote users, manage all modules
- **Team Lead:** Employee/contractor management, leave approval, performance planning
- **Employee:** Profile, leave/expense submission, performance self-assessment
- **Payroll Admin:** Payroll processing and reporting
- **Finance/Accounting:** Expense management and financial reporting
- **Project Manager:** Team management, project assignments, performance tracking
- **HR Generalist:** Daily HR operations, onboarding, offboarding
- **HR Manager:** Strategic HR, policy enforcement, team lead management
- **Auditor:** Financial and operational audits
- **Stakeholder:** View-only access for reports and analytics
- **Recruiter:** Recruitment and onboarding management
- **Trainer:** Training and development management

## Project Structure
```
sems-system/
├── database/                # Database setup and migration scripts
├── src/
│   ├── config/              # Configuration files
│   ├── controllers/         # API controllers organized by module
│   ├── middleware/          # Authentication, authorization, logging
│   ├── routes/              # API routes organized by module
│   ├── services/            # Business logic and external service integrations
│   ├── models/              # Database models
│   ├── utils/               # Utility functions
│   └── server.js            # Application entry point
├── public/                  # Static assets
├── views/                   # EJS templates
├── tests/                   # Test suite
├── CLAUDE.md                # System overview (this file)
├── AGENTS.md                # Developer guidelines
├── CONTRIBUTING.md          # Contribution guidelines
├── README.md                # Project documentation
├── package.json             # Project dependencies
└── .env                     # Environment variables
```

## Tech Stack
- **Frontend:** EJS (Embedded JavaScript), Tailwind CSS, Chart.js
- **Backend:** Node.js, Express.js
- **Database:** MySQL
- **Authentication:** JWT (JSON Web Tokens), bcrypt.js
- **Other:** Multer (file uploads), nodemon (development), helmet (security), cors (CORS)

## Key Features
### Employee Management (Core HR)
- Employee profile management (personal info, contact details, job details, emergency contacts)
- Onboarding and offboarding workflows
- Employee lifecycle management (joiners, movers, leavers)
- Document management (passport, visa, ID, educational certificates)
- Bulk operations (import/export, status updates)
- HR reports and analytics

### Leave Management
- Leave accrual system
- Multi-level leave approval workflow
- Leave balance tracking
- Leave calendar visualization
- Leave policy management
- Leave reports

### Payroll System
- Payroll cycle management (monthly, bi-weekly, custom)
- Salary structure configuration
- Employee salary assignment
- Automatic salary calculation (including overtime, deductions)
- Payroll run processing
- Payroll reports and payslips
- Bank integration

### Expense Management
- Employee expense claims
- Multi-level approval workflow
- Expense category management
- Reimbursement tracking
- Expense reports and analytics
- Mobile receipt capture (future)

### Performance Management
- Goal setting and tracking
- Performance review cycles
- 360-degree feedback
- Rating scales and calibration
- Performance improvement plans (PIPs)
- Performance analytics

### Timesheet Management
- Daily timesheet entry
- Project and task tracking
- Manager approval workflow
- Overtime calculation
- Timesheet analytics

### Shift Management (Future)
- Shift scheduling
- Shift rotation management
- Shift change requests
- Shift compliance tracking

## Security Features
- Role-based access control (RBAC)
- Secure password hashing (bcrypt.js)
- JWT-based authentication
- HTTPS/SSL support (future)
- Session management
- Role escalation and de-escalation
- Audit logging for all sensitive operations
- Input validation and sanitization
- Rate limiting (future)
- IP whitelisting (future)

## Integration Capabilities
- Email notifications (SendGrid integration)
- Document management (secure file storage)
- Payroll bank integration (bank APIs)
- HRIS integration (external HR systems)
- Expense card integration (future)
- Project management tool integration (future)

## Development Roadmap
1. **Phase 1 (Core HR):** Employee management, leave management, authentication, basic UI
2. **Phase 2 (Payroll):** Full payroll system, bank integration
3. **Phase 3 (Performance):** Performance management, goal tracking, reviews
4. **Phase 4 (Expenses):** Expense management, mobile receipt capture
5. **Phase 5 (Advanced HR):** Recruitment, onboarding workflows, training, shift management
6. **Phase 6 (Analytics):** BI dashboard, predictive analytics, reporting
7. **Phase 7 (Mobile):** Native mobile apps (iOS/Android)
8. **Phase 8 (AI):** AI-powered HR insights, sentiment analysis, chatbots

## Database Schema (High-Level)
```sql
-- Authentication and Authorization
users (
    user_id PK
    email UNIQUE
    password_hash
    role -- ENUM: SUPER_ADMIN, TEAM_LEAD, EMPLOYEE, etc.
    status
)

-- Employee Management
employees (
    emp_id PK
    first_name
    last_name
    email
    phone
    job_title
    department_id FK
    team_id FK
    manager_id FK
    status
)

-- Leaves and Absences
leaves (
    leave_id PK
    employee_id FK
    leave_type -- ENUM: CASUAL, SICK, VACATION, etc.
    start_date
    end_date
    status -- ENUM: PENDING, APPROVED, REJECTED
)

-- Payroll
payrolls (
    payroll_id PK
    employee_id FK
    period_start
    period_end
    gross_pay
    deductions
    net_pay
    status
)

-- Expenses
expenses (
    expense_id PK
    employee_id FK
    amount
    category
    status -- ENUM: PENDING, APPROVED, REJECTED
)

-- Performance Reviews
performance_reviews (
    review_id PK
    employee_id FK
    reviewer_id FK
    rating
    comments
    review_date
)
```

## Deployment
- **Dev:** `npm run dev` (nodemon local server)
- **Test:** `npm run test`
- **Production:** `npm start` (production build)

## API Documentation
- Swagger/OpenAPI documentation will be generated at `/api-docs`
- Endpoints will follow RESTful conventions
- JSON request/response format
- All endpoints require authentication (Bearer tokens)

## Coding Standards
- Follow the guidelines in [AGENTS.md](AGENTS.md)
- Use descriptive variable names
- Write modular, reusable code
- Implement proper error handling
- Add JSDoc comments for public APIs
- Keep functions focused and single-purpose

## Performance Considerations
- Database indexing for common queries
- Pagination for large datasets
- Caching for frequently accessed data (future)
- Query optimization
- Asynchronous operations for non-blocking I/O

## Future Enhancements
- AI-powered HR insights and predictions
- Machine learning for performance forecasting
- Natural language querying of HR data
- Chatbot support for employee queries
- Mobile application (iOS and Android)
- Integration with SAP, Oracle, and other ERP systems
- Blockchain for employee records security (optional)
- Gamification for employee engagement

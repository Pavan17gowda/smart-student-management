# Smart Student Management System

A full-stack web application for managing students, attendance, marks, fees, and more.

## Tech Stack

- **Frontend**: React.js + Tailwind CSS
- **Backend**: Node.js + Express.js
- **Database**: MySQL
- **Testing**: Selenium WebDriver + TestNG (Java)

## Project Structure

```
student-management-system/
├── frontend/          # React.js application
├── backend/           # Node.js Express API
├── database/          # SQL schema and seed data
├── testing/           # Selenium + TestNG automation tests
└── README.md
```

## Modules

1. Login Authentication (JWT-based, role-based)
2. Admin Dashboard (charts, analytics)
3. Student Registration (CRUD)
4. Attendance Management
5. Marks & Results
6. Fee Management
7. Reports & Analytics (export PDF/CSV)
8. User Management

## Roles

- **Admin**: Full access
- **Teacher**: Attendance, Marks
- **Student**: View own records

---

## Prerequisites

- Node.js >= 18
- MySQL >= 8.0
- Java >= 11 (for Selenium tests)
- Maven >= 3.8 (for Selenium tests)
- Chrome browser + ChromeDriver (for Selenium)

---

## Database Setup

1. Install and start MySQL
2. Create the database and run the schema:

```bash
mysql -u root -p < database/schema.sql
mysql -u root -p student_mgmt < database/seed.sql
```

---

## Backend Setup

```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your MySQL credentials
npm run dev
```

Backend runs on: `http://localhost:5000`

---

## Frontend Setup

```bash
cd frontend
npm install
npm start
```

Frontend runs on: `http://localhost:3000`

---

## Running Automation Tests

```bash
cd testing
mvn clean test
```

Test reports are generated in: `testing/target/surefire-reports/`
Extent HTML report: `testing/test-output/ExtentReport.html`

---

## Default Login Credentials

| Role    | Email                  | Password   |
|---------|------------------------|------------|
| Admin   | admin@school.com       | Admin@123  |
| Teacher | teacher@school.com     | Teacher@123|
| Student | student@school.com     | Student@123|

---

## API Base URL

`http://localhost:5000/api`

## Key Endpoints

| Method | Endpoint                        | Description              |
|--------|---------------------------------|--------------------------|
| POST   | /api/auth/login                 | Login                    |
| GET    | /api/students                   | List students            |
| POST   | /api/students                   | Create student           |
| PUT    | /api/students/:id               | Update student           |
| DELETE | /api/students/:id               | Delete student           |
| GET    | /api/attendance                 | List attendance          |
| POST   | /api/attendance                 | Mark attendance          |
| GET    | /api/marks                      | List marks               |
| POST   | /api/marks                      | Add marks                |
| GET    | /api/fees                       | List fees                |
| POST   | /api/fees                       | Add fee record           |
| GET    | /api/reports/attendance         | Attendance report        |
| GET    | /api/reports/results            | Results report           |
| GET    | /api/users                      | List users (admin only)  |

---

## Deployment

### Docker (Recommended)

```bash
docker-compose up --build
```

### Manual Deployment

1. Set `NODE_ENV=production` in backend `.env`
2. Build frontend: `cd frontend && npm run build`
3. Serve frontend build via nginx or Express static
4. Use PM2 for backend: `pm2 start backend/server.js`

---

## Features

- JWT authentication with refresh tokens
- Role-based access control
- Responsive dashboard with charts (Recharts)
- Export reports as CSV/PDF
- Input validation (frontend + backend)
- Error handling middleware
- Pagination and search
- Automated Selenium tests with TestNG + ExtentReports

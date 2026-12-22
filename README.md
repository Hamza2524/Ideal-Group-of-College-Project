# Ideal Group Of College — University Management System

A full-stack college management system built with React, Vite, Express, MongoDB, and JWT. It includes public student registration, authenticated admin/teacher/student portals, role-aware APIs, assignment submissions and grading, course file sharing, and CRUD screens for academic and campus records.

## Requirements

- Node.js 20 or newer
- MongoDB Community Server or a MongoDB Atlas connection string

## Run locally in VS Code

1. Open this folder in VS Code.
2. In a terminal, run `npm install` at the project root, then `npm install --prefix backend` and `npm install --prefix frontend`.
3. Copy `backend/.env.example` to `backend/.env` and set `MONGODB_URI` and a long random `JWT_SECRET`.
4. Run `npm run seed` to create demo records and three demo accounts.
5. Run `npm run dev`. The frontend runs at `http://localhost:5173` and the API at `http://localhost:5000`.

Demo credentials (change or remove these before deploying):

| Role | Email | Password |
|---|---|---|
| Admin | `admin@admin.com` | `CampusAdmin123!` |
| Teacher | `teacher@teacher.com` | `CampusTeacher123!` |
| Student | `student@campus.test` | `CampusStudent123!` |

Admin addresses ending in `@admin.com` and teacher addresses ending in `@teacher.com` are reserved for their matching roles. The suffix does not grant a role; authorization always uses the account role stored in the database. Running the seed script migrates the old demo admin and teacher email addresses while preserving their account IDs and passwords.

The Vite development server proxies `/api` to the backend. In production, deploy the frontend and backend behind the same origin or set `VITE_API_URL` to the API origin.

## Included modules

- **Admin:** dashboard statistics, students, teachers, departments, courses, semesters, attendance, examinations, results, fees, timetable, library, notices, and reports. Admins can create, edit, and delete student/teacher accounts and profiles, manage student fee records, and define semesters with academic year, dates, and status. Deleting a student also deletes the login and linked student records; deleting a teacher removes the login and unassigns their courses without deleting course records. Student records can be exported as an Excel-compatible CSV spreadsheet.
- **Teacher:** overview, assigned course roster and students, attendance, exams/quizzes, assignments and submissions, results, timetable, library catalog, document uploads, and notices. Teachers can check and record attendance, schedule quizzes/exams, create assignments, review/download submissions, post results, upload course documents, and add/edit/delete library catalog entries. Teachers cannot change book issue/return details, and cannot delete a book while it is issued.
- **Student:** personal profile, enrolled course/academic records, attendance, examinations/quizzes, assignment submission/status/feedback, results, fees, timetable, shared course documents, and notices. The top-right account menu provides shortcuts to Home, Attendance, Quizzes, Assignments, and Sign out.
- **Public:** email/password sign-in and student registration with name, student ID, CNIC, email, password confirmation, and phone number. Student IDs and CNICs must be unique; CNIC values are available only in admin student records and exports.

## API overview

- `POST /api/auth/register` — public student registration
- `POST /api/auth/login` — login and receive a JWT
- `GET /api/auth/me` — current account
- `/api/students`, `/api/teachers`, `/api/departments`, `/api/courses`, `/api/enrollments`, `/api/semesters`, `/api/attendance`, `/api/examinations`, `/api/results`, `/api/fees`, `/api/timetable`, `/api/library`, `/api/notices` — authenticated list/create/update/delete endpoints, with access controlled by role
- `GET /api/students/export` — admin-only CSV export of student profile and contact details, directly openable in Excel
- `POST /api/documents/upload` — teacher/admin course file upload (PDF, Office files, PNG/JPG, max 20 MB)
- `POST /api/assignments/:assignmentId/submissions` — enrolled student submits/replaces work
- `GET /api/assignments/:assignmentId/submissions` — student sees their own submission; assigned teacher/admin can review submissions
- `PATCH /api/assignments/:assignmentId/submissions/:submissionId` — assigned teacher/admin grades a submission
- `GET /api/files/:id/download` — role- and course-scoped download for course documents or submissions
- `GET /api/dashboard` — role-aware dashboard summary

Every record API accepts `GET`, `POST`, `PUT /:id`, and `DELETE /:id` as allowed by the caller's role. Student reads are scoped to the signed-in student's records. Admin access is required for account provisioning, fee and semester management, student export, and administrative writes. Teachers can view attendance and students in assigned courses, mark attendance for enrolled students, create assignments for their assigned courses, review and grade submissions, upload course documents, schedule examinations, and publish notices. File uploads are limited to 20 MB and checked against supported file types. Development uploads are stored under `backend/uploads/`; this folder is excluded from Git. Use persistent private storage and backups for deployment.

## Security and production notes

- Passwords are hashed with bcrypt; JWTs are signed with `JWT_SECRET`.
- Public registration always creates a student account; it cannot assign privileged roles.
- API requests are validated against Mongoose schemas, and writes are restricted by an explicit role/method matrix.
- Uploaded documents are stored outside the public web root, served only through an authenticated permission-checked download route, and use generated storage names rather than client filenames.
- Configure a strong secret, production `NODE_ENV`, HTTPS, database backups, rate limiting, and your deployment's CORS/origin policy before public deployment. Demo credentials and sample records are for local development only.

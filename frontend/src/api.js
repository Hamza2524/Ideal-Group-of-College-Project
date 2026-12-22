const API_URL = import.meta.env.VITE_API_URL || "";

export async function api(path, options = {}) {
  const token = localStorage.getItem("campus-token");
  const isFormData = options.body instanceof FormData;
  const response = await fetch(`${API_URL}/api${path}`, {
    ...options,
    headers: {
      ...(!isFormData ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });
  if (response.status === 204) return null;
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.message || "The request could not be completed.");
  return body;
}

export async function downloadFile(fileId, fileName) {
  const token = localStorage.getItem("campus-token");
  const response = await fetch(`${API_URL}/api/files/${fileId}/download`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.message || "The file could not be downloaded.");
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName || "download";
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function downloadStudentSpreadsheet() {
  const token = localStorage.getItem("campus-token");
  const response = await fetch(`${API_URL}/api/students/export`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.message || "Student spreadsheet could not be downloaded.");
  }
  const filename = response.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] || "ideal-college-students.csv";
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export const resources = {
  students: { title: "Students", icon: "users", fields: [{ key: "name", label: "Full name" }, { key: "email", label: "Email address", type: "email" }, { key: "password", label: "Temporary password (8+ characters)", type: "password", createOnly: true }, { key: "studentId", label: "Student ID" }, { key: "department", label: "Department", relation: "departments", optional: true }, { key: "program", label: "Program", optional: true }, { key: "year", label: "Year", type: "number" }, { key: "phone", label: "Phone", optional: true }] },
  teachers: { title: "Teachers", icon: "graduation", fields: [{ key: "name", label: "Full name" }, { key: "email", label: "Email address (@teacher.com)", type: "email" }, { key: "password", label: "Temporary password (8+ characters)", type: "password", createOnly: true }, { key: "employeeId", label: "Employee ID" }, { key: "department", label: "Department", relation: "departments", optional: true }, { key: "title", label: "Title", optional: true }, { key: "phone", label: "Phone", optional: true }] },
  departments: { title: "Departments", icon: "building", fields: [{ key: "name", label: "Department name" }, { key: "code", label: "Code" }, { key: "description", label: "Description", optional: true }, { key: "head", label: "Department head", relation: "teachers", optional: true }] },
  courses: { title: "Courses", icon: "book", fields: [{ key: "name", label: "Course name" }, { key: "code", label: "Course code" }, { key: "department", label: "Department", relation: "departments" }, { key: "teacher", label: "Instructor", relation: "teachers", optional: true }, { key: "credits", label: "Credits", type: "number" }, { key: "semester", label: "Semester", type: "semester", optionsResource: "semesters", optional: true }] },
  enrollments: { title: "Enrollments", icon: "clipboard", fields: [{ key: "student", label: "Student", relation: "students" }, { key: "course", label: "Course", relation: "courses" }, { key: "semester", label: "Semester", type: "semester", optionsResource: "semesters" }, { key: "status", label: "Status" }] },
  attendance: { title: "Attendance", icon: "calendar", fields: [{ key: "student", label: "Student", relation: "students" }, { key: "course", label: "Course", relation: "courses" }, { key: "date", label: "Date", type: "date" }, { key: "status", label: "Status" }] },
  examinations: { title: "Examinations", icon: "clipboard", fields: [{ key: "title", label: "Exam title" }, { key: "course", label: "Course", relation: "courses" }, { key: "date", label: "Date", type: "date" }, { key: "type", label: "Type" }, { key: "totalMarks", label: "Total marks", type: "number" }] },
  assignments: { title: "Assignments", icon: "clipboard", fields: [{ key: "title", label: "Assignment title" }, { key: "instructions", label: "Instructions" }, { key: "course", label: "Course", relation: "courses" }, { key: "dueDate", label: "Due date", type: "datetime-local" }, { key: "maxMarks", label: "Maximum marks", type: "number" }] },
  results: { title: "Results", icon: "chart", fields: [{ key: "student", label: "Student", relation: "students" }, { key: "examination", label: "Examination", relation: "examinations" }, { key: "marks", label: "Marks", type: "number" }, { key: "grade", label: "Grade", optional: true }] },
  fees: { title: "Fees", icon: "wallet", fields: [{ key: "student", label: "Student", relation: "students" }, { key: "description", label: "Description" }, { key: "amount", label: "Amount", type: "number" }, { key: "dueDate", label: "Due date", type: "date" }, { key: "status", label: "Status" }, { key: "paidAt", label: "Paid at", type: "date", optional: true }, { key: "reference", label: "Payment reference", optional: true }] },
  semesters: { title: "Semesters", icon: "calendar", fields: [{ key: "name", label: "Semester name" }, { key: "academicYear", label: "Academic year (e.g. 2026-2027)" }, { key: "startDate", label: "Start date", type: "date" }, { key: "endDate", label: "End date", type: "date" }, { key: "status", label: "Status" }] },
  timetable: { title: "Timetable", icon: "clock", fields: [{ key: "course", label: "Course", relation: "courses" }, { key: "day", label: "Day" }, { key: "startTime", label: "Start time" }, { key: "endTime", label: "End time" }, { key: "room", label: "Room", optional: true }] },
  library: { title: "Library", icon: "library", fields: [{ key: "title", label: "Book title" }, { key: "author", label: "Author" }, { key: "isbn", label: "ISBN", optional: true }, { key: "category", label: "Category", optional: true }, { key: "copies", label: "Copies", type: "number" }, { key: "available", label: "Available", type: "number" }, { key: "issuedTo", label: "Issued to", relation: "students", optional: true }] },
  documents: { title: "Course documents", icon: "book", fields: [{ key: "title", label: "Document title" }, { key: "course", label: "Course", relation: "courses" }, { key: "file", label: "Choose file", type: "file" }] },
  notices: { title: "Notices", icon: "bell", fields: [{ key: "title", label: "Title" }, { key: "message", label: "Message" }, { key: "audience", label: "Audience" }] }
};

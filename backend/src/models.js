import mongoose from "mongoose";

const { Schema, model } = mongoose;

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, minlength: 8, select: false },
  role: { type: String, enum: ["admin", "teacher", "student"], default: "student", required: true }
}, { timestamps: true });

const studentSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  studentId: { type: String, required: true, unique: true, trim: true },
  cnic: { type: String, trim: true, match: /^\d{13}$/, unique: true, sparse: true, select: false },
  department: { type: Schema.Types.ObjectId, ref: "Department" },
  program: { type: String, trim: true },
  year: { type: Number, min: 1, max: 10, default: 1 },
  phone: { type: String, trim: true },
  address: { type: String, trim: true },
  dateOfBirth: Date
}, { timestamps: true });

const teacherSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  employeeId: { type: String, required: true, unique: true, trim: true },
  department: { type: Schema.Types.ObjectId, ref: "Department" },
  title: { type: String, trim: true },
  phone: { type: String, trim: true },
  courses: [{ type: Schema.Types.ObjectId, ref: "Course" }]
}, { timestamps: true });

const departmentSchema = new Schema({
  name: { type: String, required: true, trim: true },
  code: { type: String, required: true, unique: true, uppercase: true, trim: true },
  description: { type: String, trim: true },
  head: { type: Schema.Types.ObjectId, ref: "Teacher" }
}, { timestamps: true });

const courseSchema = new Schema({
  name: { type: String, required: true, trim: true },
  code: { type: String, required: true, unique: true, uppercase: true, trim: true },
  department: { type: Schema.Types.ObjectId, ref: "Department", required: true },
  teacher: { type: Schema.Types.ObjectId, ref: "Teacher" },
  credits: { type: Number, min: 1, max: 12, default: 3 },
  semester: { type: String, trim: true },
  description: { type: String, trim: true }
}, { timestamps: true });

const enrollmentSchema = new Schema({
  student: { type: Schema.Types.ObjectId, ref: "Student", required: true },
  course: { type: Schema.Types.ObjectId, ref: "Course", required: true },
  semester: { type: String, required: true, trim: true },
  status: { type: String, enum: ["enrolled", "completed", "withdrawn"], default: "enrolled" }
}, { timestamps: true });
enrollmentSchema.index({ student: 1, course: 1, semester: 1 }, { unique: true });

const semesterSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  academicYear: { type: String, required: true, trim: true, match: /^\d{4}-\d{4}$/ },
  startDate: { type: Date, required: true },
  endDate: {
    type: Date,
    required: true,
    validate: {
      validator(value) { return !this.startDate || value > this.startDate; },
      message: "Semester end date must be after its start date."
    }
  },
  status: { type: String, enum: ["upcoming", "active", "completed"], default: "upcoming" }
}, { timestamps: true });
semesterSchema.index({ name: 1, academicYear: 1 }, { unique: true });

const attendanceSchema = new Schema({
  student: { type: Schema.Types.ObjectId, ref: "Student", required: true },
  course: { type: Schema.Types.ObjectId, ref: "Course", required: true },
  date: { type: Date, required: true },
  status: { type: String, enum: ["present", "absent", "late", "excused"], required: true },
  note: { type: String, trim: true }
}, { timestamps: true });
attendanceSchema.index({ student: 1, course: 1, date: 1 }, { unique: true });

const examinationSchema = new Schema({
  title: { type: String, required: true, trim: true },
  course: { type: Schema.Types.ObjectId, ref: "Course", required: true },
  date: { type: Date, required: true },
  type: { type: String, enum: ["midterm", "final", "quiz", "assignment"], default: "final" },
  totalMarks: { type: Number, required: true, min: 1 },
  room: { type: String, trim: true }
}, { timestamps: true });

const resultSchema = new Schema({
  student: { type: Schema.Types.ObjectId, ref: "Student", required: true },
  examination: { type: Schema.Types.ObjectId, ref: "Examination", required: true },
  marks: { type: Number, required: true, min: 0 },
  grade: { type: String, trim: true },
  remarks: { type: String, trim: true }
}, { timestamps: true });
resultSchema.index({ student: 1, examination: 1 }, { unique: true });

const feeSchema = new Schema({
  student: { type: Schema.Types.ObjectId, ref: "Student", required: true },
  description: { type: String, required: true, trim: true },
  amount: { type: Number, required: true, min: 0 },
  dueDate: { type: Date, required: true },
  paidAt: Date,
  status: { type: String, enum: ["pending", "paid", "overdue"], default: "pending" },
  reference: { type: String, trim: true }
}, { timestamps: true });

const timetableSchema = new Schema({
  course: { type: Schema.Types.ObjectId, ref: "Course", required: true },
  day: { type: String, enum: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], required: true },
  startTime: { type: String, required: true, match: /^\d{2}:\d{2}$/ },
  endTime: { type: String, required: true, match: /^\d{2}:\d{2}$/ },
  room: { type: String, trim: true },
  term: { type: String, trim: true }
}, { timestamps: true });

const librarySchema = new Schema({
  title: { type: String, required: true, trim: true },
  author: { type: String, required: true, trim: true },
  isbn: { type: String, trim: true },
  category: { type: String, trim: true },
  copies: { type: Number, min: 0, default: 1 },
  available: { type: Number, min: 0, default: 1 },
  issuedTo: { type: Schema.Types.ObjectId, ref: "Student" },
  dueDate: Date
}, { timestamps: true });

const noticeSchema = new Schema({
  title: { type: String, required: true, trim: true },
  message: { type: String, required: true, trim: true },
  audience: { type: String, enum: ["all", "students", "teachers"], default: "all" },
  publishedAt: { type: Date, default: Date.now },
  author: { type: Schema.Types.ObjectId, ref: "User" }
}, { timestamps: true });

const storedFileSchema = new Schema({
  storageKey: { type: String, required: true, unique: true, select: false },
  originalName: { type: String, required: true, trim: true, maxlength: 255 },
  contentType: { type: String, default: "application/octet-stream", maxlength: 255 },
  size: { type: Number, required: true, min: 1 },
  uploadedBy: { type: Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true });

const courseDocumentSchema = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 150 },
  course: { type: Schema.Types.ObjectId, ref: "Course", required: true },
  file: { type: Schema.Types.ObjectId, ref: "StoredFile", required: true },
  uploadedBy: { type: Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true });

const assignmentSchema = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 150 },
  instructions: { type: String, required: true, trim: true, maxlength: 10000 },
  course: { type: Schema.Types.ObjectId, ref: "Course", required: true },
  dueDate: { type: Date, required: true },
  maxMarks: { type: Number, required: true, min: 1 },
  createdBy: { type: Schema.Types.ObjectId, ref: "User" }
}, { timestamps: true });

const assignmentSubmissionSchema = new Schema({
  assignment: { type: Schema.Types.ObjectId, ref: "Assignment", required: true },
  student: { type: Schema.Types.ObjectId, ref: "Student", required: true },
  file: { type: Schema.Types.ObjectId, ref: "StoredFile", required: true },
  submittedAt: { type: Date, default: Date.now },
  marks: { type: Number, min: 0 },
  feedback: { type: String, trim: true, maxlength: 5000 },
  gradedAt: Date,
  gradedBy: { type: Schema.Types.ObjectId, ref: "User" }
}, { timestamps: true });
assignmentSubmissionSchema.index({ assignment: 1, student: 1 }, { unique: true });

export const User = model("User", userSchema);
export const Student = model("Student", studentSchema);
export const Teacher = model("Teacher", teacherSchema);
export const Department = model("Department", departmentSchema);
export const Course = model("Course", courseSchema);
export const Enrollment = model("Enrollment", enrollmentSchema);
export const Semester = model("Semester", semesterSchema);
export const Attendance = model("Attendance", attendanceSchema);
export const Examination = model("Examination", examinationSchema);
export const Result = model("Result", resultSchema);
export const Fee = model("Fee", feeSchema);
export const Timetable = model("Timetable", timetableSchema);
export const LibraryBook = model("LibraryBook", librarySchema);
export const Notice = model("Notice", noticeSchema);
export const StoredFile = model("StoredFile", storedFileSchema);
export const CourseDocument = model("CourseDocument", courseDocumentSchema);
export const Assignment = model("Assignment", assignmentSchema);
export const AssignmentSubmission = model("AssignmentSubmission", assignmentSubmissionSchema);

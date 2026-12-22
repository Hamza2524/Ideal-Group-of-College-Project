import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import multer from "multer";
import { randomUUID } from "node:crypto";
import { mkdir, open, unlink } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  Assignment, AssignmentSubmission, Attendance, Course, CourseDocument, Department,
  Enrollment, Examination, Fee, LibraryBook, Notice, Result, Semester, StoredFile,
  Student, Teacher, Timetable, User
} from "./models.js";
import { authenticate, allowRoles } from "./auth.js";

export const authRouter = Router();
export const apiRouter = Router();
const uploadDirectory = fileURLToPath(new URL("../uploads/", import.meta.url));
await mkdir(uploadDirectory, { recursive: true });
const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDirectory,
    filename: (_req, _file, callback) => callback(null, randomUUID())
  }),
  limits: { fileSize: 20 * 1024 * 1024, files: 1 }
});
const allowedTypes = {
  ".pdf": ["application/pdf"],
  ".doc": ["application/msword", "application/octet-stream"],
  ".docx": ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/octet-stream"],
  ".ppt": ["application/vnd.ms-powerpoint", "application/octet-stream"],
  ".pptx": ["application/vnd.openxmlformats-officedocument.presentationml.presentation", "application/octet-stream"],
  ".xls": ["application/vnd.ms-excel", "application/octet-stream"],
  ".xlsx": ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/octet-stream"],
  ".png": ["image/png"],
  ".jpg": ["image/jpeg"],
  ".jpeg": ["image/jpeg"]
};
const uploadOne = upload.single("file");

function handleUpload(req, res, next) {
  uploadOne(req, res, (error) => {
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ message: "Files must be 20 MB or smaller." });
    }
    if (error) return next(error);
    next();
  });
}

function getFileExtension(fileName) {
  const extension = fileName.toLowerCase().match(/\.[a-z0-9]+$/)?.[0];
  return extension && allowedTypes[extension] ? extension : null;
}

function safeOriginalName(fileName) {
  return fileName.replace(/^.*[\\/]/, "").replace(/[\r\n\0]/g, "").slice(0, 255);
}

async function validateStoredUpload(file) {
  const extension = getFileExtension(file.originalname);
  if (!extension || !allowedTypes[extension].includes(file.mimetype)) {
    return "Allowed files: PDF, Word, PowerPoint, Excel, PNG, or JPG.";
  }
  const handle = await open(file.path, "r");
  try {
    const signature = Buffer.alloc(8);
    const { bytesRead } = await handle.read(signature, 0, signature.length, 0);
    const bytes = signature.subarray(0, bytesRead);
    const isPdf = extension === ".pdf" && bytes.subarray(0, 5).toString() === "%PDF-";
    const isPng = extension === ".png" && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const isJpeg = [".jpg", ".jpeg"].includes(extension) && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    const isOffice = [".docx", ".pptx", ".xlsx"].includes(extension) && bytes[0] === 80 && bytes[1] === 75 && bytes[2] === 3 && bytes[3] === 4;
    const isLegacyOffice = [".doc", ".ppt", ".xls"].includes(extension) && bytes.subarray(0, 8).equals(Buffer.from([208, 207, 17, 224, 161, 177, 26, 225]));
    if (!(isPdf || isPng || isJpeg || isOffice || isLegacyOffice)) {
      return "The file content does not match its allowed file type.";
    }
    return null;
  } finally {
    await handle.close();
  }
}

async function discardUpload(file) {
  if (!file) return;
  try {
    await unlink(file.path);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

async function removeStoredFile(id) {
  const stored = await StoredFile.findById(id).select("+storageKey");
  if (!stored) return;
  await discardUpload({ path: join(uploadDirectory, stored.storageKey) });
  await StoredFile.deleteOne({ _id: stored._id });
}

async function teacherCourses(userId) {
  const teacher = await Teacher.findOne({ user: userId }).select("_id");
  if (!teacher) return [];
  return Course.find({ teacher: teacher._id }).select("_id");
}

async function canReadCourse(req, courseId) {
  if (req.user.role === "admin") return true;
  if (req.user.role === "teacher") {
    const assigned = await teacherCourses(req.user._id);
    return assigned.some((course) => course._id.equals(courseId));
  }
  const student = await studentRecord(req.user._id);
  return Boolean(student && await Enrollment.exists({ student: student._id, course: courseId, status: "enrolled" }));
}

authRouter.post("/register", async (req, res, next) => {
  try {
    const { name, studentId, cnic, email, password, confirmPassword, phone, program } = req.body;
    if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100) {
      return res.status(400).json({ message: "Enter a name between 2 and 100 characters." });
    }
    if (typeof studentId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_-]{1,31}$/.test(studentId.trim())) {
      return res.status(400).json({ message: "Enter a valid student ID using 2-32 letters, numbers, hyphens, or underscores." });
    }
    if (typeof cnic !== "string" || !/^(?:\d{13}|\d{5}-\d{7}-\d)$/.test(cnic.trim())) {
      return res.status(400).json({ message: "Enter a valid 13-digit CNIC." });
    }
    const normalizedCnic = cnic.trim().replace(/-/g, "");
    if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ message: "Enter a valid email address." });
    }
    if (typeof password !== "string" || password.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters." });
    }
    if (typeof confirmPassword !== "string" || password !== confirmPassword) {
      return res.status(400).json({ message: "Passwords do not match." });
    }
    if (typeof phone !== "string" || !/^\+?[\d\s()-]+$/.test(phone.trim()) ||
        (phone.match(/\d/g) || []).length < 7 || (phone.match(/\d/g) || []).length > 15) {
      return res.status(400).json({ message: "Enter a valid phone number with 7-15 digits." });
    }
    const normalizedEmail = email.toLowerCase().trim();
    if (!matchesEmailRole(normalizedEmail, "student")) {
      return res.status(400).json({ message: "@admin.com and @teacher.com addresses are reserved for staff accounts." });
    }
    if (await User.exists({ email: normalizedEmail })) {
      return res.status(409).json({ message: "An account with that email already exists." });
    }
    const normalizedStudentId = studentId.trim().toUpperCase();
    if (await Student.exists({ $or: [{ studentId: normalizedStudentId }, { cnic: normalizedCnic }] })) {
      return res.status(409).json({ message: "That student ID or CNIC is already registered." });
    }
    const user = await User.create({
      name: name.trim(), email: normalizedEmail, password: await bcrypt.hash(password, 12), role: "student"
    });
    let student;
    try {
      student = await Student.create({
        user: user._id, studentId: normalizedStudentId, cnic: normalizedCnic, phone: phone.trim(),
        program: typeof program === "string" ? program.trim().slice(0, 100) : ""
      });
    } catch (error) {
      await User.deleteOne({ _id: user._id });
      throw error;
    }
    res.status(201).json({ token: signToken(user), user: publicUser(user), student: { id: student.id, studentId: student.studentId } });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/login", async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({ message: "Email and password are required." });
    }
    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select("+password");
    if (!user || !(await bcrypt.compare(password, user.password)) || !matchesEmailRole(normalizedEmail, user.role)) {
      return res.status(401).json({ message: "Email or password is incorrect." });
    }
    res.json({ token: signToken(user), user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

authRouter.get("/me", authenticate, (req, res) => res.json({ user: publicUser(req.user) }));

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "1d"
  });
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

function matchesEmailRole(email, role) {
  if (email.endsWith("@admin.com")) return role === "admin";
  if (email.endsWith("@teacher.com")) return role === "teacher";
  return true;
}

const resources = {
  students: { model: Student, roles: ["admin", "teacher", "student"], populate: ["user", "department"], studentOwned: true, writable: ["admin"] },
  teachers: { model: Teacher, roles: ["admin", "teacher"], populate: ["user", "department"], writable: ["admin"] },
  departments: { model: Department, roles: ["admin", "teacher"], populate: ["head"], writable: ["admin"] },
  courses: { model: Course, roles: ["admin", "teacher", "student"], populate: ["department", "teacher"], studentCourse: true, writable: ["admin"] },
  enrollments: { model: Enrollment, roles: ["admin", "teacher", "student"], populate: ["student", "course"], studentOwned: true, writable: ["admin"] },
  attendance: { model: Attendance, roles: ["admin", "teacher", "student"], populate: ["student", "course"], studentOwned: true, writable: ["admin", "teacher"] },
  examinations: { model: Examination, roles: ["admin", "teacher", "student"], populate: ["course"], studentCourse: true, writable: ["admin", "teacher"] },
  assignments: { model: Assignment, roles: ["admin", "teacher", "student"], populate: ["course"], studentCourse: true, writable: ["admin", "teacher"] },
  results: { model: Result, roles: ["admin", "teacher", "student"], populate: ["student", "examination"], studentOwned: true, writable: ["admin", "teacher"] },
  fees: { model: Fee, roles: ["admin", "student"], populate: ["student"], studentOwned: true, writable: ["admin"] },
  semesters: { model: Semester, roles: ["admin"], populate: [], writable: ["admin"] },
  timetable: { model: Timetable, roles: ["admin", "teacher", "student"], populate: ["course"], studentCourse: true, writable: ["admin"] },
  library: { model: LibraryBook, roles: ["admin", "teacher", "student"], populate: ["issuedTo"], writable: ["admin", "teacher"] },
  documents: { model: CourseDocument, roles: ["admin", "teacher", "student"], populate: ["course", "file"], studentCourse: true, writable: ["admin", "teacher"] },
  notices: { model: Notice, roles: ["admin", "teacher", "student"], populate: ["author"], writable: ["admin", "teacher"] }
};

const writableFields = {
  students: ["studentId", "department", "program", "year", "phone", "address", "dateOfBirth"],
  teachers: ["employeeId", "department", "title", "phone", "courses"],
  departments: ["name", "code", "description", "head"],
  courses: ["name", "code", "department", "teacher", "credits", "semester", "description"],
  enrollments: ["student", "course", "semester", "status"],
  attendance: ["student", "course", "date", "status", "note"],
  examinations: ["title", "course", "date", "type", "totalMarks", "room"],
  assignments: ["title", "instructions", "course", "dueDate", "maxMarks"],
  results: ["student", "examination", "marks", "grade", "remarks"],
  fees: ["student", "description", "amount", "dueDate", "paidAt", "status", "reference"],
  semesters: ["name", "academicYear", "startDate", "endDate", "status"],
  timetable: ["course", "day", "startTime", "endTime", "room", "term"],
  library: ["title", "author", "isbn", "category", "copies", "available", "issuedTo", "dueDate"],
  documents: ["title", "course"],
  notices: ["title", "message", "audience", "publishedAt"]
};

function fieldsForWrite(resource, role) {
  if (resource === "library" && role === "teacher") {
    return ["title", "author", "isbn", "category", "copies"];
  }
  return writableFields[resource];
}

async function studentRecord(userId) {
  return Student.findOne({ user: userId }).select("_id");
}

async function queryFor(req, resource, config) {
  const query = {};
  if (req.user.role === "student") {
    const student = await studentRecord(req.user._id);
    if (!student) return null;
    if (resource === "students") query.user = req.user._id;
    else if (config.studentOwned) query.student = student._id;
    if (config.studentCourse) {
      const enrollments = await Enrollment.find({ student: student._id, status: "enrolled" }).select("course");
      query._id = { $in: enrollments.map((entry) => entry.course) };
      if (resource !== "courses") {
        delete query._id;
        query.course = { $in: enrollments.map((entry) => entry.course) };
      }
    }
    if (resource === "library") {
      return { $or: [{ issuedTo: student._id }, { issuedTo: null }, { issuedTo: { $exists: false } }] };
    }
  }
  if (req.user.role === "teacher" && ["courses", "examinations", "assignments", "timetable", "documents"].includes(resource)) {
    const teacher = await Teacher.findOne({ user: req.user._id }).select("_id");
    if (!teacher) return null;
    if (resource === "courses") query.teacher = teacher._id;
    else {
      const assigned = await Course.find({ teacher: teacher._id }).select("_id");
      query.course = { $in: assigned.map((entry) => entry._id) };
    }
  }
  if (req.user.role === "teacher" && resource === "students") {
    const teacher = await Teacher.findOne({ user: req.user._id }).select("_id");
    if (!teacher) return null;
    const courses = await Course.find({ teacher: teacher._id }).select("_id");
    const enrollments = await Enrollment.find({ course: { $in: courses.map((course) => course._id) }, status: "enrolled" }).select("student");
    query._id = { $in: [...new Set(enrollments.map((entry) => entry.student.toString()))] };
  }
  if (req.user.role === "teacher" && resource === "enrollments") {
    const teacher = await Teacher.findOne({ user: req.user._id }).select("_id");
    if (!teacher) return null;
    const courses = await Course.find({ teacher: teacher._id }).select("_id");
    query.course = { $in: courses.map((course) => course._id) };
  }
  if (req.user.role === "teacher" && ["attendance", "results", "assignments"].includes(resource)) {
    const teacher = await Teacher.findOne({ user: req.user._id }).select("_id");
    if (!teacher) return null;
    const assigned = await Course.find({ teacher: teacher._id }).select("_id");
    if (resource === "attendance" || resource === "assignments") query.course = { $in: assigned.map((entry) => entry._id) };
    else {
      const exams = await Examination.find({ course: { $in: assigned.map((entry) => entry._id) } }).select("_id");
      query.examination = { $in: exams.map((entry) => entry._id) };
    }
  }
  if (resource === "notices" && req.user.role !== "admin") {
    query.audience = { $in: ["all", req.user.role === "student" ? "students" : "teachers"] };
  }
  return query;
}

async function teacherCanAccess(req, resource, data, id) {
  if (req.user.role !== "teacher" || !["attendance", "examinations", "results", "assignments", "documents"].includes(resource)) return true;
  const teacher = await Teacher.findOne({ user: req.user._id }).select("_id");
  if (!teacher) return false;
  let courseId;
  let studentId;
  if (resource === "results") {
    let examinationId = data.examination;
    let existing;
    if (id) existing = await Result.findById(id).select("examination student");
    if (!examinationId) examinationId = existing?.examination;
    studentId = data.student || existing?.student;
    if (!examinationId) return false;
    courseId = (await Examination.findById(examinationId).select("course"))?.course;
  } else {
    let existing;
    if (id) existing = await resources[resource].model.findById(id).select("course student");
    courseId = data.course || existing?.course;
    if (resource === "attendance") studentId = data.student || existing?.student;
  }
  if (!courseId || !await Course.exists({ _id: courseId, teacher: teacher._id })) return false;
  if (studentId) return Boolean(await Enrollment.exists({ student: studentId, course: courseId, status: { $ne: "withdrawn" } }));
  return resource === "examinations" || resource === "assignments" || resource === "documents";
}

async function resultIsValid(data, id) {
  const existing = id ? await Result.findById(id).select("student examination marks") : null;
  const studentId = data.student || existing?.student;
  const examinationId = data.examination || existing?.examination;
  const marks = data.marks ?? existing?.marks;
  if (!studentId || !examinationId || !Number.isFinite(Number(marks))) return false;
  const [student, examination] = await Promise.all([
    Student.exists({ _id: studentId }),
    Examination.findById(examinationId).select("totalMarks")
  ]);
  return Boolean(student && examination && Number(marks) <= examination.totalMarks);
}

apiRouter.get("/dashboard", authenticate, async (req, res, next) => {
  try {
    const role = req.user.role;
    if (role === "admin") {
      const currentDate = new Date();
      const trendStart = new Date(Date.UTC(currentDate.getUTCFullYear(), currentDate.getUTCMonth() - 8, 1));
      const [students, teachers, departments, courses, fees, pendingFees, recentStudents, notices, enrollmentTrend] = await Promise.all([
        Student.countDocuments(), Teacher.countDocuments(), Department.countDocuments(), Course.countDocuments(),
        Fee.aggregate([{ $match: { status: "paid" } }, { $group: { _id: null, total: { $sum: "$amount" } } }]),
        Fee.countDocuments({ status: { $ne: "paid" } }),
        Student.find().sort({ createdAt: -1 }).limit(5).populate("user", "name email").lean(),
        Notice.find().sort({ publishedAt: -1 }).limit(4).lean(),
        Student.aggregate([
          { $match: { createdAt: { $gte: trendStart } } },
          { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, count: { $sum: 1 } } },
          { $sort: { _id: 1 } }
        ])
      ]);
      return res.json({ role, stats: { students, teachers, departments, courses, revenue: fees[0]?.total || 0, pendingFees }, recentStudents, notices, enrollmentTrend });
    }
    if (role === "student") {
      const student = await Student.findOne({ user: req.user._id }).populate("department").lean();
      if (!student) return res.status(404).json({ message: "Student profile was not found." });
      const [enrollments, attendance, results, fees, notices] = await Promise.all([
        Enrollment.find({ student: student._id, status: "enrolled" }).populate("course").lean(),
        Attendance.find({ student: student._id }).lean(),
        Result.find({ student: student._id }).populate("examination").lean(),
        Fee.find({ student: student._id }).lean(),
        Notice.find({ audience: { $in: ["all", "students"] } }).sort({ publishedAt: -1 }).limit(4).lean()
      ]);
      const present = attendance.filter((entry) => ["present", "late"].includes(entry.status)).length;
      return res.json({ role, student, stats: { courses: enrollments.length, attendance: attendance.length ? Math.round(present / attendance.length * 100) : 0, results: results.length, pendingFees: fees.filter((fee) => fee.status !== "paid").length }, enrollments, attendance, results, fees, notices });
    }
    const teacher = await Teacher.findOne({ user: req.user._id }).populate("courses").lean();
    const assignedCourses = teacher ? await Course.find({ teacher: teacher._id }).populate("department").lean() : [];
    const [students, examinations, notices] = await Promise.all([
      Student.countDocuments(), teacher ? Examination.countDocuments({ course: { $in: assignedCourses.map((course) => course._id) }, date: { $gte: new Date() } }) : 0,
      Notice.find({ audience: { $in: ["all", "teachers"] } }).sort({ publishedAt: -1 }).limit(4).lean()
    ]);
    return res.json({ role, teacher: teacher ? { ...teacher, courses: assignedCourses } : null, stats: { courses: assignedCourses.length, students, examinations }, notices });
  } catch (error) {
    next(error);
  }
});

apiRouter.use(authenticate);
apiRouter.get("/students/export", allowRoles("admin"), async (_req, res, next) => {
  try {
    const students = await Student.find().select("+cnic").sort({ studentId: 1 })
      .populate("user", "name email")
      .populate("department", "name")
      .lean();
    const columns = [
      ["Student ID", (student) => student.studentId],
      ["CNIC", (student) => student.cnic],
      ["Name", (student) => student.user?.name],
      ["Email", (student) => student.user?.email],
      ["Department", (student) => student.department?.name],
      ["Program", (student) => student.program],
      ["Year", (student) => student.year],
      ["Phone", (student) => student.phone],
      ["Address", (student) => student.address],
      ["Date of birth", (student) => student.dateOfBirth],
      ["Registered at", (student) => student.createdAt]
    ];
    const csvCell = (value) => {
      const text = value instanceof Date ? value.toISOString().slice(0, 10) : String(value ?? "");
      const safe = /^[\t\r ]*[=+\-@]/.test(text) ? `'${text}` : text;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const csv = [
      columns.map(([label]) => csvCell(label)).join(","),
      ...students.map((student) => columns.map(([, getValue]) => csvCell(getValue(student))).join(","))
    ].join("\r\n");
    const date = new Date().toISOString().slice(0, 10);
    res.type("text/csv; charset=utf-8");
    res.attachment(`ideal-college-students-${date}.csv`);
    res.send(`\uFEFF${csv}`);
  } catch (error) {
    next(error);
  }
});
apiRouter.post("/documents/upload", allowRoles("admin", "teacher"), handleUpload, async (req, res, next) => {
  let storedFile;
  try {
    if (!req.file) return res.status(400).json({ message: "Choose a file to upload." });
    const invalidFile = await validateStoredUpload(req.file);
    if (invalidFile) {
      await discardUpload(req.file);
      return res.status(400).json({ message: invalidFile });
    }
    const { title, course } = req.body;
    if (typeof title !== "string" || title.trim().length < 2 || title.trim().length > 150 || !mongoose.isValidObjectId(course)) {
      await discardUpload(req.file);
      return res.status(400).json({ message: "A document title and valid course are required." });
    }
    if (!await canReadCourse(req, course)) {
      await discardUpload(req.file);
      return res.status(403).json({ message: "Teachers can upload files only to courses they teach." });
    }
    storedFile = await StoredFile.create({
      storageKey: req.file.filename,
      originalName: safeOriginalName(req.file.originalname),
      contentType: req.file.mimetype,
      size: req.file.size,
      uploadedBy: req.user._id
    });
    const document = await CourseDocument.create({ title: title.trim(), course, file: storedFile._id, uploadedBy: req.user._id });
    res.status(201).json(await document.populate(["course", "file"]));
  } catch (error) {
    if (storedFile) await removeStoredFile(storedFile._id);
    else await discardUpload(req.file);
    next(error);
  }
});

apiRouter.post("/assignments/:assignmentId/submissions", allowRoles("student"), handleUpload, async (req, res, next) => {
  let storedFile;
  try {
    if (!req.file) return res.status(400).json({ message: "Choose a file to submit." });
    const invalidFile = await validateStoredUpload(req.file);
    if (invalidFile) {
      await discardUpload(req.file);
      return res.status(400).json({ message: invalidFile });
    }
    if (!mongoose.isValidObjectId(req.params.assignmentId)) {
      await discardUpload(req.file);
      return res.status(400).json({ message: "Invalid assignment ID." });
    }
    const [student, assignment] = await Promise.all([
      studentRecord(req.user._id),
      Assignment.findById(req.params.assignmentId).select("course")
    ]);
    if (!student || !assignment) {
      await discardUpload(req.file);
      return res.status(404).json({ message: "Student profile or assignment was not found." });
    }
    if (!await Enrollment.exists({ student: student._id, course: assignment.course, status: "enrolled" })) {
      await discardUpload(req.file);
      return res.status(403).json({ message: "You can submit only assignments for courses you are enrolled in." });
    }
    storedFile = await StoredFile.create({
      storageKey: req.file.filename,
      originalName: safeOriginalName(req.file.originalname),
      contentType: req.file.mimetype,
      size: req.file.size,
      uploadedBy: req.user._id
    });
    const previous = await AssignmentSubmission.findOneAndUpdate(
      { assignment: assignment._id, student: student._id },
      {
        $set: { file: storedFile._id, submittedAt: new Date(), feedback: "" },
        $unset: { marks: 1, gradedAt: 1, gradedBy: 1 }
      },
      { new: false, upsert: true, setDefaultsOnInsert: true }
    ).select("file");
    if (previous?.file && !previous.file.equals(storedFile._id)) await removeStoredFile(previous.file);
    const submission = await AssignmentSubmission.findOne({ assignment: assignment._id, student: student._id }).populate("file");
    res.status(201).json(submission);
  } catch (error) {
    if (storedFile) await removeStoredFile(storedFile._id);
    else await discardUpload(req.file);
    next(error);
  }
});

apiRouter.get("/assignments/:assignmentId/submissions", allowRoles("admin", "teacher", "student"), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.assignmentId)) return res.status(400).json({ message: "Invalid assignment ID." });
    const assignment = await Assignment.findById(req.params.assignmentId).select("course");
    if (!assignment) return res.status(404).json({ message: "Assignment not found." });
    if (!await canReadCourse(req, assignment.course)) return res.status(403).json({ message: "You do not have access to this course." });
    const query = { assignment: assignment._id };
    if (req.user.role === "student") {
      const student = await studentRecord(req.user._id);
      if (!student) return res.status(404).json({ message: "Student profile was not found." });
      query.student = student._id;
    }
    const submissions = await AssignmentSubmission.find(query).sort({ submittedAt: -1 })
      .populate({ path: "student", populate: { path: "user", select: "name email" } })
      .populate("file").lean();
    res.json(submissions);
  } catch (error) { next(error); }
});

apiRouter.patch("/assignments/:assignmentId/submissions/:submissionId", allowRoles("admin", "teacher"), async (req, res, next) => {
  try {
    const { assignmentId, submissionId } = req.params;
    if (!mongoose.isValidObjectId(assignmentId) || !mongoose.isValidObjectId(submissionId)) {
      return res.status(400).json({ message: "Invalid assignment or submission ID." });
    }
    const [assignment, submission] = await Promise.all([
      Assignment.findById(assignmentId).select("course maxMarks"),
      AssignmentSubmission.findOne({ _id: submissionId, assignment: assignmentId })
    ]);
    if (!assignment || !submission) return res.status(404).json({ message: "Assignment submission not found." });
    if (!await canReadCourse(req, assignment.course)) return res.status(403).json({ message: "Teachers can grade only submissions for their assigned courses." });
    const { marks, feedback = "" } = req.body;
    if (!Number.isFinite(marks) || marks < 0 || marks > assignment.maxMarks) {
      return res.status(400).json({ message: `Marks must be between 0 and ${assignment.maxMarks}.` });
    }
    if (typeof feedback !== "string" || feedback.length > 5000) return res.status(400).json({ message: "Feedback must be 5,000 characters or fewer." });
    submission.marks = marks;
    submission.feedback = feedback.trim();
    submission.gradedAt = new Date();
    submission.gradedBy = req.user._id;
    await submission.save();
    await submission.populate([
      { path: "student", populate: { path: "user", select: "name email" } },
      { path: "file" }
    ]);
    res.json(submission);
  } catch (error) { next(error); }
});

apiRouter.get("/files/:id/download", allowRoles("admin", "teacher", "student"), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid file ID." });
    const [document, submission, stored] = await Promise.all([
      CourseDocument.findOne({ file: req.params.id }).select("course"),
      AssignmentSubmission.findOne({ file: req.params.id }).populate("assignment", "course").select("student assignment"),
      StoredFile.findById(req.params.id).select("+storageKey")
    ]);
    if (!stored) return res.status(404).json({ message: "File not found." });
    if (!document && !submission) return res.status(404).json({ message: "File is not attached to an accessible record." });
    let allowed = false;
    if (document) allowed = await canReadCourse(req, document.course);
    if (submission) {
      if (req.user.role === "student") {
        const student = await studentRecord(req.user._id);
        allowed = Boolean(student && student._id.equals(submission.student));
      } else {
        allowed = await canReadCourse(req, submission.assignment.course);
      }
    }
    if (!allowed) return res.status(403).json({ message: "You do not have permission to download this file." });
    res.type(stored.contentType).attachment(stored.originalName);
    res.sendFile(join(uploadDirectory, stored.storageKey));
  } catch (error) { next(error); }
});

for (const [resource, config] of Object.entries(resources)) {
  const path = `/${resource}`;
  apiRouter.get(path, allowRoles(...config.roles), async (req, res, next) => {
    try {
      const query = await queryFor(req, resource, config);
      if (query === null) return res.json([]);
      const recordsQuery = config.model.find(query).sort({ createdAt: -1 }).limit(500).populate(config.populate);
      if (resource === "students" && req.user.role === "admin") recordsQuery.select("+cnic");
      const records = await recordsQuery.lean();
      res.json(records);
    } catch (error) { next(error); }
  });
  apiRouter.post(path, allowRoles(...config.writable), async (req, res, next) => {
    try {
      if (resource === "documents") return res.status(400).json({ message: "Use the course document upload form." });
      if (resource === "students" || resource === "teachers") {
        const { name, email, password } = req.body;
        if (typeof name !== "string" || name.trim().length < 2 ||
            typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
            typeof password !== "string" || password.length < 8) {
          return res.status(400).json({ message: "Name, valid email, and a password of at least 8 characters are required." });
        }
        const normalizedEmail = email.toLowerCase().trim();
        if (!matchesEmailRole(normalizedEmail, resource === "teachers" ? "teacher" : "student")) {
          return res.status(400).json({ message: "Admin and teacher email domains are reserved for their matching roles." });
        }
        if (resource === "teachers" && !normalizedEmail.endsWith("@teacher.com")) {
          return res.status(400).json({ message: "Teacher email addresses must end in @teacher.com." });
        }
        const user = await User.create({
          name: name.trim(), email: normalizedEmail,
          password: await bcrypt.hash(password, 12),
          role: resource === "students" ? "student" : "teacher"
        });
        const data = Object.fromEntries(writableFields[resource].filter((key) => key in req.body).map((key) => [key, req.body[key]]));
        data.user = user._id;
        const created = await config.model.create(data);
        return res.status(201).json(await created.populate(config.populate));
      }
      const data = Object.fromEntries(fieldsForWrite(resource, req.user.role).filter((key) => key in req.body).map((key) => [key, req.body[key]]));
      if (resource === "notices") data.author = req.user._id;
      if (resource === "assignments") data.createdBy = req.user._id;
      if (resource === "library" && req.user.role === "teacher") data.available = data.copies ?? 1;
      if (resource === "results" && !await resultIsValid(data)) return res.status(400).json({ message: "Result marks must be between zero and the examination total." });
      if (!await teacherCanAccess(req, resource, data)) return res.status(403).json({ message: "Teachers can only manage their assigned courses." });
      const created = await config.model.create(data);
      res.status(201).json(await created.populate(config.populate));
    } catch (error) { next(error); }
  });
  apiRouter.put(`${path}/:id`, allowRoles(...config.writable), async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid record ID." });
      const data = Object.fromEntries(fieldsForWrite(resource, req.user.role).filter((key) => key in req.body).map((key) => [key, req.body[key]]));
      if (resource === "students" || resource === "teachers") {
        const profile = await config.model.findById(req.params.id).select("user");
        if (!profile) return res.status(404).json({ message: "Record not found." });
        const accountUpdates = {};
        if ("name" in req.body) {
          if (typeof req.body.name !== "string" || req.body.name.trim().length < 2 || req.body.name.trim().length > 100) {
            return res.status(400).json({ message: "Enter a name between 2 and 100 characters." });
          }
          accountUpdates.name = req.body.name.trim();
        }
        if ("email" in req.body) {
          if (typeof req.body.email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(req.body.email.trim())) {
            return res.status(400).json({ message: "Enter a valid email address." });
          }
          const normalizedEmail = req.body.email.toLowerCase().trim();
          const role = resource === "teachers" ? "teacher" : "student";
          if (!matchesEmailRole(normalizedEmail, role) ||
              (resource === "teachers" && !normalizedEmail.endsWith("@teacher.com"))) {
            return res.status(400).json({ message: "Use @teacher.com for teacher accounts; staff domains cannot be used for student accounts." });
          }
          accountUpdates.email = normalizedEmail;
        }
        if (Object.keys(accountUpdates).length) {
          const account = await User.findByIdAndUpdate(profile.user, { $set: accountUpdates }, { new: true, runValidators: true });
          if (!account) return res.status(404).json({ message: "Associated user account was not found." });
        }
      }
      if (resource === "results" && !await resultIsValid(data, req.params.id)) return res.status(400).json({ message: "Result marks must be between zero and the examination total." });
      if (!await teacherCanAccess(req, resource, data, req.params.id)) return res.status(403).json({ message: "Teachers can only manage their assigned courses." });
      const updated = await config.model.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true }).populate(config.populate);
      if (!updated) return res.status(404).json({ message: "Record not found." });
      res.json(updated);
    } catch (error) { next(error); }
  });
  apiRouter.delete(`${path}/:id`, allowRoles(...config.writable), async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid record ID." });
      if (resource === "library" && req.user.role === "teacher") {
        const book = await LibraryBook.findById(req.params.id).select("issuedTo");
        if (!book) return res.status(404).json({ message: "Record not found." });
        if (book.issuedTo) return res.status(409).json({ message: "Return this book before removing it from the catalog." });
      }
      if (!await teacherCanAccess(req, resource, {}, req.params.id)) return res.status(403).json({ message: "Teachers can only manage their assigned courses." });
      if (resource === "students") {
        const student = await Student.findById(req.params.id).select("user");
        if (!student) return res.status(404).json({ message: "Record not found." });
        await Promise.all([
          Enrollment.deleteMany({ student: student._id }),
          Attendance.deleteMany({ student: student._id }),
          Result.deleteMany({ student: student._id }),
          Fee.deleteMany({ student: student._id }),
          LibraryBook.updateMany({ issuedTo: student._id }, { $unset: { issuedTo: "", dueDate: "" } })
        ]);
        const submissions = await AssignmentSubmission.find({ student: student._id }).select("file");
        await AssignmentSubmission.deleteMany({ student: student._id });
        await Promise.all(submissions.map((submission) => removeStoredFile(submission.file)));
        await Student.deleteOne({ _id: student._id });
        await User.deleteOne({ _id: student.user });
        return res.status(204).end();
      }
      if (resource === "teachers") {
        const teacher = await Teacher.findById(req.params.id).select("user");
        if (!teacher) return res.status(404).json({ message: "Record not found." });
        await Promise.all([
          Course.updateMany({ teacher: teacher._id }, { $unset: { teacher: "" } }),
          Department.updateMany({ head: teacher._id }, { $unset: { head: "" } })
        ]);
        await Teacher.deleteOne({ _id: teacher._id });
        await User.deleteOne({ _id: teacher.user });
        return res.status(204).end();
      }
      if (resource === "documents") {
        const document = await CourseDocument.findById(req.params.id).select("file");
        if (!document) return res.status(404).json({ message: "Record not found." });
        await CourseDocument.deleteOne({ _id: document._id });
        await removeStoredFile(document.file);
        return res.status(204).end();
      }
      if (resource === "assignments") {
        const assignment = await Assignment.findById(req.params.id).select("_id");
        if (!assignment) return res.status(404).json({ message: "Record not found." });
        const submissions = await AssignmentSubmission.find({ assignment: assignment._id }).select("file");
        await AssignmentSubmission.deleteMany({ assignment: assignment._id });
        await Promise.all(submissions.map((submission) => removeStoredFile(submission.file)));
        await Assignment.deleteOne({ _id: assignment._id });
        return res.status(204).end();
      }
      const removed = await config.model.findByIdAndDelete(req.params.id);
      if (!removed) return res.status(404).json({ message: "Record not found." });
      res.status(204).end();
    } catch (error) { next(error); }
  });
}

apiRouter.get("/reports/summary", authenticate, allowRoles("admin"), async (_req, res, next) => {
  try {
    const byStatus = await Fee.aggregate([{ $group: { _id: "$status", count: { $sum: 1 }, amount: { $sum: "$amount" } } }]);
    const enrollments = await Enrollment.aggregate([{ $group: { _id: "$semester", count: { $sum: 1 } } }, { $sort: { _id: 1 } }]);
    res.json({ fees: byStatus, enrollments });
  } catch (error) { next(error); }
});

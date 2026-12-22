import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import {
  Attendance, Course, Department, Enrollment, Examination, Fee, LibraryBook,
  Notice, Result, Student, Teacher, Timetable, User
} from "./models.js";

if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI must be configured.");
await mongoose.connect(process.env.MONGODB_URI);
const password = async (value) => bcrypt.hash(value, 12);
const seedUser = async (email, legacyEmail, name, role, rawPassword) => {
  const legacyUser = await User.findOne({ email: legacyEmail });
  if (legacyUser) {
    if (legacyUser.role !== role) throw new Error(`The legacy demo account ${legacyEmail} has the wrong role.`);
    const conflictingUser = await User.findOne({ email });
    if (conflictingUser && !conflictingUser._id.equals(legacyUser._id)) {
      throw new Error(`Cannot migrate ${legacyEmail}; ${email} is already in use.`);
    }
    if (legacyUser.email !== email) {
      legacyUser.email = email;
      await legacyUser.save();
    }
    return legacyUser;
  }
  const user = await User.findOneAndUpdate(
    { email },
    { $setOnInsert: { name, email, role, password: await password(rawPassword) } },
    { upsert: true, new: true }
  );
  if (user.role !== role) throw new Error(`The demo account ${email} has the wrong role.`);
  return user;
};
const [adminUser, teacherUser, studentUser] = await Promise.all([
  seedUser("admin@admin.com", "admin@campus.test", "Alex Morgan", "admin", "CampusAdmin123!"),
  seedUser("teacher@teacher.com", "teacher@campus.test", "Dr. Jordan Lee", "teacher", "CampusTeacher123!"),
  seedUser("student@campus.test", "student@campus.test", "Sam Taylor", "student", "CampusStudent123!")
]);
const department = await Department.findOneAndUpdate(
  { code: "CS" },
  { $setOnInsert: { name: "Computer Science", code: "CS", description: "Computing, software, and information systems." } },
  { upsert: true, new: true }
);
const teacher = await Teacher.findOneAndUpdate(
  { user: teacherUser._id },
  { $setOnInsert: { user: teacherUser._id, employeeId: "EMP-2024-01", department: department._id, title: "Associate Professor" } },
  { upsert: true, new: true }
);
department.head = teacher._id;
await department.save();
const courses = await Promise.all([
  Course.findOneAndUpdate({ code: "CS101" }, { $setOnInsert: { name: "Introduction to Computer Science", code: "CS101", department: department._id, teacher: teacher._id, credits: 3, semester: "Fall 2026" } }, { upsert: true, new: true }),
  Course.findOneAndUpdate({ code: "CS204" }, { $setOnInsert: { name: "Data Structures", code: "CS204", department: department._id, teacher: teacher._id, credits: 4, semester: "Fall 2026" } }, { upsert: true, new: true })
]);
for (const course of courses) {
  if (!course.teacher && teacher.courses.some((courseId) => courseId.equals(course._id))) {
    course.teacher = teacher._id;
    await course.save();
  }
}
teacher.courses = courses.filter((course) => course.teacher?.equals(teacher._id)).map((course) => course._id);
await teacher.save();
const student = await Student.findOneAndUpdate(
  { user: studentUser._id },
  { $setOnInsert: { user: studentUser._id, studentId: "STU-2026-001", department: department._id, program: "BSc Computer Science", year: 2 } },
  { upsert: true, new: true }
);
await Promise.all(courses.map((course) => Enrollment.findOneAndUpdate(
  { student: student._id, course: course._id, semester: "Fall 2026" },
  { $setOnInsert: { student: student._id, course: course._id, semester: "Fall 2026" } },
  { upsert: true }
)));
const examination = await Examination.findOneAndUpdate(
  { title: "Midterm Assessment", course: courses[0]._id },
  { $setOnInsert: { title: "Midterm Assessment", course: courses[0]._id, date: new Date("2027-01-20"), type: "midterm", totalMarks: 100, room: "Science 204" } },
  { upsert: true, new: true }
);
await Result.findOneAndUpdate(
  { student: student._id, examination: examination._id },
  { $setOnInsert: { student: student._id, examination: examination._id, marks: 87, grade: "A" } },
  { upsert: true }
);
await Attendance.findOneAndUpdate(
  { student: student._id, course: courses[0]._id, date: new Date("2026-09-14T00:00:00.000Z") },
  { $setOnInsert: { student: student._id, course: courses[0]._id, date: new Date("2026-09-14T00:00:00.000Z"), status: "present" } },
  { upsert: true }
);
await Fee.findOneAndUpdate(
  { student: student._id, description: "Fall 2026 tuition" },
  { $setOnInsert: { student: student._id, description: "Fall 2026 tuition", amount: 4200, dueDate: new Date("2027-02-01"), status: "pending" } },
  { upsert: true }
);
await Timetable.findOneAndUpdate(
  { course: courses[0]._id, day: "Monday", startTime: "09:00" },
  { $setOnInsert: { course: courses[0]._id, day: "Monday", startTime: "09:00", endTime: "10:30", room: "Science 204", term: "Fall 2026" } },
  { upsert: true }
);
await LibraryBook.findOneAndUpdate(
  { isbn: "9780132350884" },
  { $setOnInsert: { title: "Clean Code", author: "Robert C. Martin", isbn: "9780132350884", category: "Software Engineering", copies: 4, available: 4 } },
  { upsert: true }
);
await Notice.findOneAndUpdate(
  { title: "Welcome to Fall 2026" },
  { $setOnInsert: { title: "Welcome to Fall 2026", message: "The new semester begins September 8. Check your timetable for class locations.", audience: "all", author: adminUser._id } },
  { upsert: true }
);
console.log("Seed complete. Demo admin, teacher, and student accounts are ready.");
await mongoose.disconnect();

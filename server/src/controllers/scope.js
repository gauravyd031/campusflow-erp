import mongoose from "mongoose";
import { Faculty, Student, Subject } from "../models/index.js";
import { HttpError } from "../middleware/http.js";

export const trusted = mongoose.trusted;
export const list = values => trusted({ $in: values });

export async function scope(user) {
  if (user.role === "admin") return { students: {}, records: {}, subjects: {} };
  if (user.role === "student") {
    const student = await Student.findOne({ user: user._id }).select("_id course semester");
    return {
      students: { user: user._id },
      records: { student: list(student ? [student._id] : []) },
      subjects: student ? { course: student.course, semester: trusted({ $lte: student.semester }) } : { _id: list([]) }
    };
  }
  const faculty = await Faculty.findOne({ user: user._id }).select("_id");
  const subjects = faculty ? await Subject.find({ faculty: faculty._id }).select("course semester") : [];
  return {
    students: subjects.length ? { $or: subjects.map(({ course, semester }) => ({ course, semester })), admissionStatus: "approved" } : { _id: list([]) },
    records: { subject: list(subjects.map(subject => subject._id)) },
    subjects: { _id: list(subjects.map(subject => subject._id)) }
  };
}

export async function requireRecord(query) {
  const document = await query;
  if (!document) throw new HttpError(404, "Record unavailable");
  return document;
}

export async function roster(user, subjectId, entries, historical = false, { includeStudents = false } = {}) {
  const visibility = await scope(user);
  const subject = await requireRecord(Subject.findOne({ $and: [visibility.subjects, { _id: subjectId, isActive: true }] }));
  const students = await Student.find({
    _id: list(entries.map(entry => entry.student)),
    course: subject.course,
    semester: historical ? trusted({ $gte: subject.semester }) : subject.semester,
    admissionStatus: "approved"
  });
  if (students.length !== entries.length) throw new HttpError(400, "Students must belong to the selected class");
  return includeStudents ? { subject, students } : subject;
}

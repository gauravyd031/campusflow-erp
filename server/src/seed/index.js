import bcrypt from "bcryptjs";
import mongoose from "mongoose";

import { env } from "../config/env.js";

import {
  connectDatabase,
  disconnectDatabase
} from "../config/database.js";

import {
  createDatabaseIndexes
} from "../config/createIndexes.js";

import {
  ROLES,
  ADMISSION_STATUS,
  ATTENDANCE_STATUS,
  PAYMENT_STATUS,
  PAYMENT_METHODS
} from "../config/constants.js";

import {
  User,
  Student,
  Faculty,
  Course,
  Subject,
  Attendance,
  FeeStructure,
  FeePayment,
  Result,
  models
} from "../models/index.js";

import {
  adminData,
  facultyData,
  courseData,
  studentData,
  guardianNames,
  locations
} from "./data.js";

import {
  addDays,
  addMonths,
  getCampusDate
} from "../utils/dates.js";

import {
  calculateFeeTotal,
  toMinorUnits
} from "../utils/money.js";

import { calculateGrade } from "../utils/academics.js";
import { createRandomGenerator } from "./random.js";

const random = createRandomGenerator(env.SEED_RANDOM);

const today = getCampusDate(new Date(), env.TIMEZONE);

const resetRequested = process.argv.includes("--reset");

const studentCount = studentData.length;

const batchSize = 500;

function assertSeedConfiguration() {
  if (env.NODE_ENV === "production") {
    throw new Error("Production seeding is forbidden");
  }

  if (!env.SEED_ENABLED) {
    throw new Error("Set SEED_ENABLED=true to enable development seeding");
  }

  if (
    env.SEED_PASSWORD.length < 10 ||
    Buffer.byteLength(env.SEED_PASSWORD, "utf8") > 72
  ) {
    throw new Error("A valid development seed password is required");
  }

  const unknownArguments = process.argv
    .slice(2)
    .filter((argument) => argument !== "--reset");

  if (unknownArguments.length > 0) {
    throw new Error(
      `Unsupported arguments: ${unknownArguments.join(", ")}`
    );
  }
}

function assertDevelopmentDatabase(connection) {
  if (!/_(dev|test)$/i.test(connection.name)) {
    throw new Error(
      "Seeding requires a database name ending in _dev or _test"
    );
  }
}

async function assertEmptyDatabase() {
  const populatedModels = [];

  for (const model of models) {
    const exists = await model.exists({});

    if (exists) {
      populatedModels.push(model.modelName);
    }
  }

  if (populatedModels.length > 0) {
    throw new Error(
      `Database already contains records in ${populatedModels.join(", ")}. Use npm run seed:reset to rebuild development data.`
    );
  }
}

async function resetDatabase() {
  const deletionResults = [];

  for (const model of [...models].reverse()) {
    const result = await model.deleteMany({});

    deletionResults.push({
      collection: model.collection.name,
      deleted: result.deletedCount
    });
  }

  console.table(deletionResults);
}

async function insertBatches(model, documents) {
  let inserted = 0;

  for (let index = 0; index < documents.length; index += batchSize) {
    const batch = documents.slice(index, index + batchSize);

    const result = await model.insertMany(batch, {
      ordered: true,
      limit: 100
    });

    inserted += result.length;
  }

  return inserted;
}

function studentEmail(index) {
  return `student${String(index + 1).padStart(3, "0")}@campusflow.test`;
}

function buildStudentPlans() {
  return studentData.map(([name, gender], index) => {
    const courseIndex = index % courseData.length;

    const admissionStatus =
      index < 35
        ? ADMISSION_STATUS.APPROVED
        : index < 38
          ? ADMISSION_STATUS.PENDING
          : ADMISSION_STATUS.REJECTED;

    const semester =
      admissionStatus === ADMISSION_STATUS.APPROVED && index < 24
        ? 2
        : 1;

    const daysSinceApplication =
      admissionStatus === ADMISSION_STATUS.APPROVED
        ? semester === 2
          ? random.integer(190, 330)
          : random.integer(35, 165)
        : random.integer(2, 28);

    const appliedAt = addDays(today, -daysSinceApplication);

    const admissionDate =
      admissionStatus === ADMISSION_STATUS.APPROVED
        ? addDays(appliedAt, random.integer(1, 5))
        : null;

    return {
      index,
      name,
      gender,
      courseIndex,
      semester,
      admissionStatus,
      appliedAt,
      admissionDate,
      email: studentEmail(index)
    };
  });
}

async function buildPasswordHashes(count) {
  const hashes = [];

  for (let index = 0; index < count; index += 4) {
    const size = Math.min(4, count - index);

    const batch = await Promise.all(
      Array.from(
        { length: size },
        () => bcrypt.hash(env.SEED_PASSWORD, env.BCRYPT_ROUNDS)
      )
    );

    hashes.push(...batch);
  }

  return hashes;
}

async function seedUsers(studentPlans) {
  const accountCount = 1 + facultyData.length + studentPlans.length;

  console.log(`Hashing credentials for ${accountCount} accounts...`);

  const passwordHashes = await buildPasswordHashes(accountCount);

  const documents = [
    {
      ...adminData,
      role: ROLES.ADMIN,
      passwordHash: passwordHashes[0],
      isActive: true,
      createdAt: addDays(today, -420),
      updatedAt: addDays(today, -420)
    },

    ...facultyData.map((faculty, index) => ({
      name: faculty.name,
      email: faculty.email,
      role: ROLES.FACULTY,
      passwordHash: passwordHashes[index + 1],
      isActive: true,
      createdAt: addDays(today, -390 + index),
      updatedAt: addDays(today, -390 + index)
    })),

    ...studentPlans.map((plan, index) => ({
      name: plan.name,
      email: plan.email,
      role: ROLES.STUDENT,
      passwordHash: passwordHashes[1 + facultyData.length + index],
      isActive: plan.admissionStatus === ADMISSION_STATUS.APPROVED,
      createdAt: plan.appliedAt,
      updatedAt: plan.admissionDate ?? plan.appliedAt
    }))
  ];

  const users = await User.insertMany(documents, {
    ordered: true
  });

  return {
    admin: users[0],
    facultyUsers: users.slice(1, 1 + facultyData.length),
    studentUsers: users.slice(1 + facultyData.length)
  };
}

async function seedFaculty(facultyUsers) {
  const documents = facultyData.map((faculty, index) => ({
    user: facultyUsers[index]._id,
    employeeId: faculty.employeeId,
    department: faculty.department,
    designation: faculty.designation,
    phone: faculty.phone,
    subjects: []
  }));

  return Faculty.insertMany(documents);
}

async function seedCourses() {
  const documents = courseData.map((course) => ({
    name: course.name,
    code: course.code,
    department: course.department,
    durationSems: course.durationSems,
    description: course.description,
    isActive: true,
    subjects: []
  }));

  return Course.insertMany(documents);
}

async function seedSubjects(courses, faculties) {
  const documents = [];

  for (const [courseIndex, course] of courseData.entries()) {
    for (const subject of course.subjects) {
      documents.push({
        name: subject.name,
        code: subject.code,
        semester: subject.semester,
        credits: subject.credits,
        course: courses[courseIndex]._id,
        faculty: faculties[subject.facultyIndex]._id,
        isActive: true
      });
    }
  }

  const subjects = await Subject.insertMany(documents);

  for (const course of courses) {
    course.subjects = subjects
      .filter((subject) => subject.course.equals(course._id))
      .map((subject) => subject._id);

    await course.save();
  }

  for (const faculty of faculties) {
    faculty.subjects = subjects
      .filter((subject) => subject.faculty.equals(faculty._id))
      .map((subject) => subject._id);

    await faculty.save();
  }

  return subjects;
}

async function seedStudents({
  studentPlans,
  studentUsers,
  courses,
  admin
}) {
  const documents = studentPlans.map((plan, index) => {
    const course = courses[plan.courseIndex];

    const location = locations[index % locations.length];

    const surname = plan.name.split(" ").at(-1);

    const guardianName = guardianNames[index % guardianNames.length];

    const admissionYear = plan.appliedAt.getUTCFullYear();

    const enrollmentNo = [
      "CF",
      admissionYear,
      course.code,
      String(index + 1).padStart(4, "0")
    ].join("-");

    const yearOfBirth =
      admissionYear - random.integer(18, 21);

    const dob = new Date(
      Date.UTC(
        yearOfBirth,
        random.integer(0, 11),
        random.integer(1, 28)
      )
    );

    const reviewed =
      plan.admissionStatus !== ADMISSION_STATUS.PENDING;

    const rejected =
      plan.admissionStatus === ADMISSION_STATUS.REJECTED;

    const reviewedAt = reviewed
      ? plan.admissionDate ?? addDays(plan.appliedAt, 1)
      : null;

    return {
      user: studentUsers[index]._id,
      enrollmentNo,
      course: course._id,
      semester: plan.semester,
      dob,
      gender: plan.gender,
      phone: `+91 91000 ${String(10000 + index)}`,
      address: {
        line1: `${random.integer(1, 240)}, ${location.locality}`,
        line2: `Block ${String.fromCharCode(65 + (index % 8))}`,
        city: location.city,
        state: location.state,
        postalCode: location.postalCode,
        country: "India"
      },
      guardian: {
        name: `${guardianName} ${surname}`,
        relationship: index % 2 === 0 ? "Father" : "Mother",
        phone: `+91 92000 ${String(10000 + index)}`,
        email: `guardian${String(index + 1).padStart(3, "0")}@campusflow.test`
      },
      admissionStatus: plan.admissionStatus,
      admissionDate: plan.admissionDate,
      reviewedBy: reviewed ? admin._id : null,
      reviewedAt,
      rejectionReason: rejected
        ? "Required academic documents could not be verified."
        : null,
      createdAt: plan.appliedAt,
      updatedAt: reviewedAt ?? plan.appliedAt
    };
  });

  return Student.insertMany(documents);
}

async function seedFeeStructures(courses, admin) {
  const documents = [];

  for (const [index, course] of courses.entries()) {
    const configuration = courseData[index];

    for (const semester of [1, 2]) {
      const dueOffset =
        semester === 1
          ? [-15, 12, -7][index]
          : [10, -20, 25][index];

      const components = [
        {
          label: "Tuition Fee",
          amount: toMinorUnits(configuration.tuition)
        },
        {
          label: "Laboratory Fee",
          amount: toMinorUnits(configuration.laboratory)
        },
        {
          label: "Library Fee",
          amount: toMinorUnits(1800)
        },
        {
          label: "Examination Fee",
          amount: toMinorUnits(2500)
        },
        {
          label: "Student Welfare",
          amount: toMinorUnits(1200)
        }
      ];

      if (semester === 1) {
        components.push({
          label: "Admission Fee",
          amount: toMinorUnits(5000)
        });
      }

      documents.push({
        course: course._id,
        semester,
        components,
        dueDate: addDays(today, dueOffset),
        isActive: true,
        createdBy: admin._id,
        createdAt: addDays(today, -360),
        updatedAt: addDays(today, -360)
      });
    }
  }

  return FeeStructure.insertMany(documents);
}

function subjectKey(courseId, semester) {
  return `${courseId.toString()}:${semester}`;
}

function groupSubjects(subjects) {
  const grouped = new Map();

  for (const subject of subjects) {
    const key = subjectKey(subject.course, subject.semester);

    if (!grouped.has(key)) {
      grouped.set(key, []);
    }

    grouped.get(key).push(subject);
  }

  return grouped;
}

function buildFacultyUserMap(faculties) {
  return new Map(
    faculties.map((faculty) => [
      faculty._id.toString(),
      faculty.user
    ])
  );
}

function attendanceStatus(attendanceProbability) {
  const value = random.next();

  if (value < attendanceProbability - 0.06) {
    return ATTENDANCE_STATUS.PRESENT;
  }

  if (value < attendanceProbability) {
    return ATTENDANCE_STATUS.LATE;
  }

  return ATTENDANCE_STATUS.ABSENT;
}

async function seedAttendance(students, subjects, faculties) {
  const groupedSubjects = groupSubjects(subjects);

  const facultyUsers = buildFacultyUserMap(faculties);

  const startDate = addMonths(today, -3);

  const documents = [];

  const approvedStudents = students.filter(
    (student) =>
      student.admissionStatus === ADMISSION_STATUS.APPROVED
  );

  const attendanceProfiles = new Map(
    approvedStudents.map((student, index) => [
      student._id.toString(),
      index % 8 === 0
        ? random.integer(58, 73) / 100
        : random.integer(80, 98) / 100
    ])
  );

  for (
    let date = startDate;
    date < today;
    date = addDays(date, 1)
  ) {
    const dayOfWeek = date.getUTCDay();

    if (dayOfWeek === 0 || dayOfWeek === 6) {
      continue;
    }

    const dayIndex = Math.floor(
      (date.getTime() - startDate.getTime()) / 86400000
    );

    for (const student of approvedStudents) {
      if (student.admissionDate > date) {
        continue;
      }

      const semesterSubjects = groupedSubjects.get(
        subjectKey(student.course, student.semester)
      );

      if (!semesterSubjects?.length) {
        throw new Error(
          `Missing subjects for ${student.enrollmentNo}`
        );
      }

      const scheduledSubjects = semesterSubjects.filter(
        (_, subjectIndex) =>
          (dayIndex + subjectIndex) % 3 !== 0
      );

      const probability = attendanceProfiles.get(
        student._id.toString()
      );

      for (const subject of scheduledSubjects) {
        const markedBy = facultyUsers.get(
          subject.faculty.toString()
        );

        const status = attendanceStatus(probability);

        const recordedAt = new Date(date);

        recordedAt.setUTCHours(
          random.integer(4, 10),
          random.integer(0, 59),
          0,
          0
        );

        documents.push({
          student: student._id,
          subject: subject._id,
          date,
          status,
          markedBy,
          remarks:
            status === ATTENDANCE_STATUS.LATE
              ? "Arrived after the scheduled start."
              : "",
          createdAt: recordedAt,
          updatedAt: recordedAt
        });
      }
    }
  }

  return insertBatches(Attendance, documents);
}

function createPaymentDate(earliest, latest) {
  const availableDays = Math.floor(
    (latest.getTime() - earliest.getTime()) / 86400000
  );

  if (availableDays < 0) {
    throw new Error("Invalid payment date range");
  }

  const date = addDays(
    earliest,
    random.integer(0, availableDays)
  );

  date.setUTCHours(
    random.integer(4, 11),
    random.integer(0, 59),
    0,
    0
  );

  return date;
}

async function seedPayments(students, structures, admin) {
  const structureMap = new Map(
    structures.map((structure) => [
      subjectKey(structure.course, structure.semester),
      structure
    ])
  );

  const documents = [];

  let sequence = 1;

  function recordPayment({
    student,
    structure,
    amount,
    status,
    paidOn
  }) {
    const sequenceId = String(sequence).padStart(6, "0");

    const year = paidOn.getUTCFullYear();

    documents.push({
      student: student._id,
      structure: structure._id,
      amountPaid: amount,
      method: random.pick(PAYMENT_METHODS),
      transactionId: `CF-TXN-${year}-${sequenceId}`,
      receiptNo: `CF-RCP-${year}-${sequenceId}`,
      status,
      paidOn,
      recordedBy: admin._id,
      notes:
        status === PAYMENT_STATUS.PAID
          ? "Semester fees settled."
          : "Installment payment received.",
      createdAt: paidOn,
      updatedAt: paidOn
    });

    sequence += 1;
  }

  const approvedStudents = students.filter(
    (student) =>
      student.admissionStatus === ADMISSION_STATUS.APPROVED
  );

  for (const [index, student] of approvedStudents.entries()) {
    for (
      let semester = 1;
      semester <= student.semester;
      semester += 1
    ) {
      const structure = structureMap.get(
        subjectKey(student.course, semester)
      );

      if (!structure) {
        throw new Error("Missing semester fee structure");
      }

      const total = calculateFeeTotal(structure.components);

      const previousSemester = semester < student.semester;

      const paymentMode = previousSemester
        ? "full"
        : index % 7 === 0
          ? "unpaid"
          : index % 3 === 0
            ? "partial"
            : index % 4 === 0
              ? "installments"
              : "full";

      if (paymentMode === "unpaid") {
        continue;
      }

      const earliest = previousSemester
        ? addDays(student.admissionDate, 1)
        : new Date(
            Math.max(
              student.admissionDate.getTime(),
              addDays(today, -85).getTime()
            )
          );

      const latest = previousSemester
        ? addDays(student.admissionDate, 55)
        : addDays(today, -1);

      if (paymentMode === "installments") {
        const midpoint = new Date(
          Math.floor(
            (earliest.getTime() + latest.getTime()) / 2
          )
        );

        const firstAmount = Math.floor(total * 0.5);

        const firstDate = createPaymentDate(
          earliest,
          midpoint
        );

        const secondDate = createPaymentDate(
          addDays(midpoint, 1),
          latest
        );

        recordPayment({
          student,
          structure,
          amount: firstAmount,
          status: PAYMENT_STATUS.PARTIAL,
          paidOn: firstDate
        });

        recordPayment({
          student,
          structure,
          amount: total - firstAmount,
          status: PAYMENT_STATUS.PAID,
          paidOn: secondDate
        });

        continue;
      }

      const paidOn = createPaymentDate(earliest, latest);

      const amount =
        paymentMode === "partial"
          ? Math.floor(total * random.pick([0.3, 0.5, 0.65]))
          : total;

      recordPayment({
        student,
        structure,
        amount,
        status:
          paymentMode === "partial"
            ? PAYMENT_STATUS.PARTIAL
            : PAYMENT_STATUS.PAID,
        paidOn
      });
    }
  }

  return insertBatches(FeePayment, documents);
}

function generateMarks(studentIndex) {
  const performanceBand = studentIndex % 12;

  if (performanceBand === 0) {
    return {
      internal: random.integer(26, 30),
      external: random.integer(62, 70)
    };
  }

  if (performanceBand === 1) {
    return {
      internal: random.integer(22, 28),
      external: random.integer(52, 64)
    };
  }

  if (performanceBand === 2 && random.chance(0.65)) {
    return {
      internal: random.integer(8, 15),
      external: random.integer(12, 23)
    };
  }

  if (performanceBand === 3) {
    return {
      internal: random.integer(12, 19),
      external: random.integer(26, 38)
    };
  }

  return {
    internal: random.integer(16, 29),
    external: random.integer(31, 65)
  };
}

async function seedResults(students, subjects, faculties) {
  const groupedSubjects = groupSubjects(subjects);

  const facultyUsers = buildFacultyUserMap(faculties);

  const documents = [];

  const approvedStudents = students.filter(
    (student) =>
      student.admissionStatus === ADMISSION_STATUS.APPROVED
  );

  for (const [index, student] of approvedStudents.entries()) {
    for (
      let semester = 1;
      semester <= student.semester;
      semester += 1
    ) {
      const semesterSubjects = groupedSubjects.get(
        subjectKey(student.course, semester)
      );

      if (!semesterSubjects?.length) {
        throw new Error("Missing subjects for result generation");
      }

      const previousSemester = semester < student.semester;

      const publishedAt = previousSemester
        ? addDays(student.admissionDate, 150)
        : addDays(today, -random.integer(2, 14));

      for (const subject of semesterSubjects) {
        const { internal, external } = generateMarks(index);

        const calculated = calculateGrade(internal, external);

        documents.push({
          student: student._id,
          subject: subject._id,
          semester,
          internal,
          external,
          ...calculated,
          enteredBy: facultyUsers.get(subject.faculty.toString()),
          publishedAt,
          createdAt: addDays(publishedAt, -1),
          updatedAt: publishedAt
        });
      }
    }
  }

  return insertBatches(Result, documents);
}

async function verifySeed() {
  const [
    adminCount,
    facultyAccountCount,
    studentAccountCount,
    facultyCount,
    enrolledCount,
    approvedCount,
    pendingCount,
    rejectedCount,
    courseCount,
    subjectCount,
    attendanceCount,
    structureCount,
    paymentCount,
    resultCount
  ] = await Promise.all([
    User.countDocuments({ role: ROLES.ADMIN }),
    User.countDocuments({ role: ROLES.FACULTY }),
    User.countDocuments({ role: ROLES.STUDENT }),
    Faculty.countDocuments(),
    Student.countDocuments(),
    Student.countDocuments({
      admissionStatus: ADMISSION_STATUS.APPROVED
    }),
    Student.countDocuments({
      admissionStatus: ADMISSION_STATUS.PENDING
    }),
    Student.countDocuments({
      admissionStatus: ADMISSION_STATUS.REJECTED
    }),
    Course.countDocuments(),
    Subject.countDocuments(),
    Attendance.countDocuments(),
    FeeStructure.countDocuments(),
    FeePayment.countDocuments(),
    Result.countDocuments()
  ]);

  const expectedCounts = [
    ["Administrators", adminCount, 1],
    ["Faculty accounts", facultyAccountCount, 3],
    ["Student accounts", studentAccountCount, studentCount],
    ["Faculty profiles", facultyCount, 3],
    ["Student profiles", enrolledCount, studentCount],
    ["Approved admissions", approvedCount, 35],
    ["Pending admissions", pendingCount, 3],
    ["Rejected admissions", rejectedCount, 2],
    ["Courses", courseCount, 3],
    ["Subjects", subjectCount, 18],
    ["Fee structures", structureCount, 6],
    ["Results", resultCount, 177]
  ];

  for (const [label, actual, expected] of expectedCounts) {
    if (actual !== expected) {
      throw new Error(
        `${label} verification failed. Expected ${expected}, received ${actual}.`
      );
    }
  }

  if (attendanceCount === 0 || paymentCount === 0) {
    throw new Error("Attendance or payment data is missing");
  }

  const overpayments = await FeePayment.aggregate([
    {
      $group: {
        _id: {
          student: "$student",
          structure: "$structure"
        },
        paid: {
          $sum: "$amountPaid"
        }
      }
    },
    {
      $lookup: {
        from: FeeStructure.collection.name,
        localField: "_id.structure",
        foreignField: "_id",
        as: "structure"
      }
    },
    {
      $unwind: "$structure"
    },
    {
      $project: {
        paid: 1,
        total: {
          $sum: "$structure.components.amount"
        }
      }
    },
    {
      $match: {
        $expr: {
          $gt: ["$paid", "$total"]
        }
      }
    }
  ]);

  if (overpayments.length > 0) {
    throw new Error("Seed verification detected overpayments");
  }

  return {
    Administrators: adminCount,
    "Faculty accounts": facultyAccountCount,
    "Student accounts": studentAccountCount,
    "Faculty profiles": facultyCount,
    "Student profiles": enrolledCount,
    "Approved admissions": approvedCount,
    "Pending admissions": pendingCount,
    "Rejected admissions": rejectedCount,
    Courses: courseCount,
    Subjects: subjectCount,
    "Attendance records": attendanceCount,
    "Fee structures": structureCount,
    Payments: paymentCount,
    Results: resultCount
  };
}

function printDemoCredentials() {
  console.log("\nDevelopment demo credentials\n");

  console.table([
    {
      role: "Admin",
      email: adminData.email,
      password: env.SEED_PASSWORD
    },
    ...facultyData.map((faculty) => ({
      role: "Faculty",
      email: faculty.email,
      password: env.SEED_PASSWORD
    })),
    {
      role: "Student",
      email: studentEmail(0),
      password: env.SEED_PASSWORD
    },
    {
      role: "Student",
      email: studentEmail(1),
      password: env.SEED_PASSWORD
    },
    {
      role: "Student",
      email: studentEmail(2),
      password: env.SEED_PASSWORD
    }
  ]);

  console.log(
    "Approved student accounts: student001@campusflow.test through student035@campusflow.test"
  );

  console.log(
    "Pending and rejected student accounts are inactive."
  );
}

async function main() {
  try {
    assertSeedConfiguration();

    const connection = await connectDatabase();

    assertDevelopmentDatabase(connection);

    console.log(`Connected to development database ${connection.name}.`);

    if (resetRequested) {
      console.log("Clearing registered application collections...");

      await resetDatabase();
    } else {
      await assertEmptyDatabase();
    }

    console.log("Creating database indexes...");

    await createDatabaseIndexes();

    const studentPlans = buildStudentPlans();

    console.log("Creating user accounts...");

    const {
      admin,
      facultyUsers,
      studentUsers
    } = await seedUsers(studentPlans);

    console.log("Creating faculty profiles...");

    const faculties = await seedFaculty(facultyUsers);

    console.log("Creating courses...");

    const courses = await seedCourses();

    console.log("Creating subjects and teaching assignments...");

    const subjects = await seedSubjects(courses, faculties);

    console.log("Creating student profiles and admissions...");

    const students = await seedStudents({
      studentPlans,
      studentUsers,
      courses,
      admin
    });

    console.log("Creating semester fee structures...");

    const structures = await seedFeeStructures(courses, admin);

    console.log("Generating three months of attendance...");

    await seedAttendance(students, subjects, faculties);

    console.log("Generating fee transactions...");

    await seedPayments(students, structures, admin);

    console.log("Generating academic results...");

    await seedResults(students, subjects, faculties);

    console.log("Verifying generated data...");

    const statistics = await verifySeed();

    console.table(statistics);

    console.log("Development database seeded successfully.");

    printDemoCredentials();
  } catch (error) {
    console.error("\nSeeding failed.");

    if (error instanceof mongoose.Error.ValidationError) {
      for (const validationError of Object.values(error.errors)) {
        console.error(
          `${validationError.path}: ${validationError.message}`
        );
      }
    } else if (error.code === 11000) {
      console.error(
        "A unique database constraint was violated.",
        Object.keys(error.keyPattern ?? {}).join(", ")
      );
    } else {
      console.error(error.message);
    }

    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
}

await main();

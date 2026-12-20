export const adminData = Object.freeze({
  name: "Aarav Kapoor",
  email: "admin@campusflow.test"
});

export const facultyData = Object.freeze([
  {
    name: "Dr. Ananya Sharma",
    email: "ananya.sharma@campusflow.test",
    employeeId: "FAC-001",
    department: "Computer Science",
    designation: "Associate Professor",
    phone: "+91 90000 10001"
  },
  {
    name: "Dr. Rohan Mehta",
    email: "rohan.mehta@campusflow.test",
    employeeId: "FAC-002",
    department: "Management Studies",
    designation: "Assistant Professor",
    phone: "+91 90000 10002"
  },
  {
    name: "Dr. Priya Nair",
    email: "priya.nair@campusflow.test",
    employeeId: "FAC-003",
    department: "Electronics and Communication",
    designation: "Professor",
    phone: "+91 90000 10003"
  }
]);

export const courseData = Object.freeze([
  {
    name: "B.Tech Computer Science and Engineering",
    code: "CSE",
    department: "Computer Science",
    durationSems: 8,
    description:
      "Computer science fundamentals, software engineering, data structures and modern computing systems.",
    tuition: 64000,
    laboratory: 6500,
    subjects: [
      {
        name: "Programming Fundamentals",
        code: "CSE101",
        semester: 1,
        credits: 4,
        facultyIndex: 0
      },
      {
        name: "Engineering Mathematics I",
        code: "CSE102",
        semester: 1,
        credits: 4,
        facultyIndex: 2
      },
      {
        name: "Professional Communication",
        code: "CSE103",
        semester: 1,
        credits: 3,
        facultyIndex: 1
      },
      {
        name: "Data Structures and Algorithms",
        code: "CSE201",
        semester: 2,
        credits: 4,
        facultyIndex: 0
      },
      {
        name: "Digital Logic Design",
        code: "CSE202",
        semester: 2,
        credits: 4,
        facultyIndex: 2
      },
      {
        name: "Software Project Management",
        code: "CSE203",
        semester: 2,
        credits: 3,
        facultyIndex: 1
      }
    ]
  },
  {
    name: "Bachelor of Business Administration",
    code: "BBA",
    department: "Management Studies",
    durationSems: 6,
    description:
      "Business strategy, management, accounting, entrepreneurship and organizational leadership.",
    tuition: 42000,
    laboratory: 2500,
    subjects: [
      {
        name: "Principles of Management",
        code: "BBA101",
        semester: 1,
        credits: 4,
        facultyIndex: 1
      },
      {
        name: "Business Computing",
        code: "BBA102",
        semester: 1,
        credits: 3,
        facultyIndex: 0
      },
      {
        name: "Financial Accounting",
        code: "BBA103",
        semester: 1,
        credits: 4,
        facultyIndex: 1
      },
      {
        name: "Organizational Behaviour",
        code: "BBA201",
        semester: 2,
        credits: 4,
        facultyIndex: 1
      },
      {
        name: "Business Analytics",
        code: "BBA202",
        semester: 2,
        credits: 4,
        facultyIndex: 0
      },
      {
        name: "Marketing Management",
        code: "BBA203",
        semester: 2,
        credits: 3,
        facultyIndex: 1
      }
    ]
  },
  {
    name: "B.Tech Electronics and Communication Engineering",
    code: "ECE",
    department: "Electronics and Communication",
    durationSems: 8,
    description:
      "Electronic systems, semiconductor technology, signal processing and communication networks.",
    tuition: 58000,
    laboratory: 7500,
    subjects: [
      {
        name: "Basic Electrical Engineering",
        code: "ECE101",
        semester: 1,
        credits: 4,
        facultyIndex: 2
      },
      {
        name: "Applied Physics",
        code: "ECE102",
        semester: 1,
        credits: 4,
        facultyIndex: 2
      },
      {
        name: "Introduction to Computing",
        code: "ECE103",
        semester: 1,
        credits: 3,
        facultyIndex: 0
      },
      {
        name: "Electronic Devices and Circuits",
        code: "ECE201",
        semester: 2,
        credits: 4,
        facultyIndex: 2
      },
      {
        name: "Signals and Systems",
        code: "ECE202",
        semester: 2,
        credits: 4,
        facultyIndex: 2
      },
      {
        name: "Embedded Programming",
        code: "ECE203",
        semester: 2,
        credits: 3,
        facultyIndex: 0
      }
    ]
  }
]);

export const studentData = Object.freeze([
  ["Ishaan Verma", "male"],
  ["Aditi Joshi", "female"],
  ["Kabir Singh", "male"],
  ["Meera Iyer", "female"],
  ["Arjun Patel", "male"],
  ["Kavya Reddy", "female"],
  ["Vivaan Malhotra", "male"],
  ["Diya Shah", "female"],
  ["Aditya Rao", "male"],
  ["Anika Das", "female"],
  ["Reyansh Gupta", "male"],
  ["Saanvi Kulkarni", "female"],
  ["Dev Khanna", "male"],
  ["Riya Chatterjee", "female"],
  ["Krish Menon", "male"],
  ["Myra Jain", "female"],
  ["Atharv Mishra", "male"],
  ["Tara Pillai", "female"],
  ["Yash Agarwal", "male"],
  ["Anvi Bhat", "female"],
  ["Dhruv Saxena", "male"],
  ["Sara Thomas", "female"],
  ["Neil Desai", "male"],
  ["Avni Kapoor", "female"],
  ["Rudra Shetty", "male"],
  ["Aarohi Sinha", "female"],
  ["Kunal Banerjee", "male"],
  ["Nisha Yadav", "female"],
  ["Ayaan Khan", "male"],
  ["Simran Kaur", "female"],
  ["Vihaan Bose", "male"],
  ["Ira Narayan", "female"],
  ["Harsh Tiwari", "male"],
  ["Zoya Ansari", "female"],
  ["Manav Bansal", "male"],
  ["Sneha Pandey", "female"],
  ["Om Prakash", "male"],
  ["Nandini Roy", "female"],
  ["Raj Mallick", "male"],
  ["Pooja Anand", "female"]
]);

export const guardianNames = Object.freeze([
  "Rajesh",
  "Sunita",
  "Vikram",
  "Neelam",
  "Suresh",
  "Anita",
  "Deepak",
  "Sonal",
  "Mahesh",
  "Kiran"
]);

export const locations = Object.freeze([
  {
    city: "Bengaluru",
    state: "Karnataka",
    postalCode: "560001",
    locality: "Indiranagar"
  },
  {
    city: "Mumbai",
    state: "Maharashtra",
    postalCode: "400001",
    locality: "Fort"
  },
  {
    city: "Pune",
    state: "Maharashtra",
    postalCode: "411001",
    locality: "Camp"
  },
  {
    city: "Hyderabad",
    state: "Telangana",
    postalCode: "500001",
    locality: "Abids"
  },
  {
    city: "Chennai",
    state: "Tamil Nadu",
    postalCode: "600001",
    locality: "George Town"
  },
  {
    city: "New Delhi",
    state: "Delhi",
    postalCode: "110001",
    locality: "Connaught Place"
  },
  {
    city: "Kolkata",
    state: "West Bengal",
    postalCode: "700001",
    locality: "BBD Bagh"
  },
  {
    city: "Ahmedabad",
    state: "Gujarat",
    postalCode: "380001",
    locality: "Lal Darwaja"
  }
]);

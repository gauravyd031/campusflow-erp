const grades = [
  [90, "O", 10], [80, "A+", 9], [70, "A", 8], [60, "B+", 7],
  [50, "B", 6], [45, "C", 5], [40, "P", 4], [0, "F", 0]
];

export function readMark(value, max) {
  if (!/^\d{1,2}(?:\.\d{1,2})?$/.test(value)) return null;
  const mark = Number(value);
  return mark <= max ? mark : null;
}

export function previewGrade(internal, external) {
  const first = readMark(internal, 30);
  const second = readMark(external, 70);
  if (first == null || second == null) return null;
  const total = Math.round((first + second) * 100) / 100;
  const [, grade, gradePoint] = grades.find(([minimum]) => total >= minimum);
  return { internal: first, external: second, total, grade, gradePoint, status: total >= 40 ? "pass" : "fail" };
}

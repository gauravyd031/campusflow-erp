import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api.js";

const analytics = (metric) => `/analytics/${metric}`;
const collection = (path, params) => ({ path, params });

const requests = {
  admin: {
    overview: analytics("overview"),
    attendance: analytics("attendance-trend"),
    financial: analytics("fee-collection"),
    grades: analytics("grade-distribution"),
    admissions: analytics("admissions"),
    activity: collection("/students", { limit: 5, sort: "newest" }),
    dues: collection("/fees/structures", { limit: 100 })
  },
  faculty: {
    overview: analytics("overview"),
    attendance: analytics("attendance-trend"),
    grades: analytics("grade-distribution"),
    subjects: collection("/subjects", { limit: 100 }),
    activity: collection("/attendance", { limit: 5 })
  },
  student: {
    overview: analytics("overview"),
    attendance: analytics("attendance-trend"),
    grades: analytics("grade-distribution"),
    dues: "/fees/dues",
    results: collection("/results", { limit: 5 }),
    activity: collection("/attendance", { limit: 5 })
  }
};

export function useDashboard(user) {
  return useQuery({
    queryKey: ["dashboard", user.id, user.role],
    queryFn: async ({ signal }) => {
      const entries = Object.entries(requests[user.role]);
      const responses = await Promise.all(entries.map(async ([key, request]) => {
        const { path, params } = typeof request === "string" ? { path: request } : request;
        const response = await api.get(path, { params, signal });
        return [key, response.data.data];
      }));

      return Object.fromEntries(responses);
    },
    refetchInterval: 30000
  });
}

export const number = (value) => new Intl.NumberFormat().format(value ?? 0);
export const percentage = (value) => `${number(value)}%`;

export function cash(minor, currency) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 })
    .format((minor ?? 0) / 100);
}

export function campusDate(value, options = { month: "short", day: "numeric" }) {
  return value ? new Intl.DateTimeFormat(undefined, { ...options, timeZone: "UTC" }).format(new Date(value)) : "";
}

export function periodLabel(value) {
  return value.length === 7 ? campusDate(`${value}-01`, { month: "short", year: "2-digit" }) : campusDate(value);
}

export function attendanceChange(rows) {
  if (rows.length < 2) return null;
  const midpoint = Math.floor(rows.length / 2);
  const rate = (group) => {
    const total = group.reduce((sum, row) => sum + row.total, 0);
    const attended = group.reduce((sum, row) => sum + (row.present ?? 0) + (row.late ?? 0), 0);
    return total ? attended / total * 100 : 0;
  };
  return Math.round((rate(rows.slice(midpoint)) - rate(rows.slice(0, midpoint))) * 10) / 10;
}

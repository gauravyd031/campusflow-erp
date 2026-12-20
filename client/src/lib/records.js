import { api } from "./api.js";

export async function read(path, params, signal) {
  const response = await api.get(path, { params, signal });
  return response.data.data;
}

export async function write(method, path, data) {
  const response = await api.request({ method, url: path, data });
  return response.data.data;
}

export async function readAll(path, signal) {
  const first = await read(path, { limit: 100 }, signal);
  const pages = Math.ceil(first.total / first.limit);
  const rows = [...first.items];
  for (let page = 2; page <= pages; page += 1) {
    const next = await read(path, { page, limit: first.limit }, signal);
    rows.push(...next.items);
  }
  return rows;
}

export function errorText(error) {
  return error?.response?.data?.message || "The request could not be completed. Try again.";
}

export const recordId = (row) => row?.id ?? row?._id;

export async function download(path, params, name) {
  const response = await api.get(path, { params, responseType: "blob" });
  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

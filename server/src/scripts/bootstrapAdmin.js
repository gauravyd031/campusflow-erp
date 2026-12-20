import bcrypt from "bcryptjs";
import { z } from "zod";
import { env } from "../config/env.js";
import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { createDatabaseIndexes } from "../config/createIndexes.js";
import { User } from "../models/index.js";

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(10).refine((value) => Buffer.byteLength(value, "utf8") <= 72)
});

async function main() {
  const [, , name, email] = process.argv;
  const input = schema.safeParse({ name, email, password: process.env.BOOTSTRAP_ADMIN_PASSWORD });
  if (process.argv.length !== 4 || !input.success) {
    throw new Error("Supply a name, valid email and BOOTSTRAP_ADMIN_PASSWORD of at least 10 characters and at most 72 bytes.");
  }
  await connectDatabase();
  if (env.NODE_ENV !== "production") await createDatabaseIndexes();

  const existing = await User.findOne({ email: input.data.email }).select("role isActive");
  if (existing) {
    if (existing.role === "admin" && existing.isActive) {
      console.log("An active administrator already uses that email.");
      return;
    }
    throw new Error("That email belongs to another account or an inactive administrator.");
  }
  if (await User.exists({ role: "admin" })) {
    throw new Error("An administrator account already exists. Create additional administrators through the authenticated API.");
  }

  await User.create({
    name: input.data.name,
    email: input.data.email,
    passwordHash: await bcrypt.hash(input.data.password, env.BCRYPT_ROUNDS),
    role: "admin",
    isActive: true
  });
  console.log("Administrator account created.");
}

try {
  await main();
} catch (error) {
  console.error(error.code === 11000 ? "An account with that email already exists." : error.message);
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}

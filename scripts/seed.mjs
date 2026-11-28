// Seeds the public demo workspace. Usage: npm run db:seed
import { neon } from "@neondatabase/serverless";
import { readFileSync, existsSync } from "node:fs";
import { seedDemo, DEMO_USERS, DEMO_PASSWORD } from "../src/lib/seed.js";

if (!process.env.DATABASE_URL && existsSync(".env.local")) {
  for (const l of readFileSync(".env.local", "utf8").split("\n")) {
    const m = l.match(/^([A-Z_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
const sql = neon(process.env.DATABASE_URL);
const res = await seedDemo(sql);
console.log("Seeded demo workspace:", res);
console.log("Demo logins (password " + DEMO_PASSWORD + "):", DEMO_USERS.map((u) => `${u[0]} (${u[2]})`).join(", "));

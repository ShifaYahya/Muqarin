// Drops all Muqarin tables. Usage: node scripts/reset.mjs  (destructive!)
import { neon } from "@neondatabase/serverless";
import { readFileSync } from "node:fs";
for (const l of readFileSync(".env.local", "utf8").split("\n")) { const m = l.match(/^([A-Z_]+)=(.*)$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2]; }
const sql = neon(process.env.DATABASE_URL);
await sql.query("drop table if exists activity, po_lines, purchase_orders, quote_lines, quotes, suppliers, items, users, orgs cascade");
console.log("dropped");

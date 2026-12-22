import fs from "node:fs";
import dotenv from "dotenv";
import { neon } from "@neondatabase/serverless";

dotenv.config({
    path: ".env.local",
    quiet: true
});

if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL missing");
}

const sql = neon(process.env.DATABASE_URL);

const schema = fs.readFileSync(
    "database/schema.sql",
    "utf8"
).replace(/^\uFEFF/, "");

const statements = schema
    .split(";")
    .map(s => s.trim())
    .filter(Boolean);

await sql.transaction(
    statements.map(statement => sql.query(statement))
);

console.log("Database schema: PASS");

const tables = await sql`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
    ORDER BY table_name
`;

console.table(tables);

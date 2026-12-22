import dotenv from "dotenv";
import { neon } from "@neondatabase/serverless";

dotenv.config({
    path: ".env.local",
    quiet: true
});

const sql = neon(process.env.DATABASE_URL);

const users = await sql`
    SELECT id, username
    FROM users
    WHERE username = 'supernova'
`;

if (users.length !== 1) {
    throw new Error("Target user not found");
}

const user = users[0];

const items = [
    {
        title: "IAM Security Report",
        content: "FreeIPA and Active Directory integration test document."
    },
    {
        title: "Infrastructure Audit",
        content: "Private infrastructure security checklist."
    },
    {
        title: "Passkey Verification Report",
        content: "WebAuthn authentication and session validation test."
    }
];

for (const item of items) {
    await sql`
        INSERT INTO private_items (user_id, title, content)
        SELECT ${user.id}, ${item.title}, ${item.content}
        WHERE NOT EXISTS (
            SELECT 1
            FROM private_items
            WHERE user_id = ${user.id}
              AND title = ${item.title}
        )
    `;
}

const result = await sql`
    SELECT title, created_at
    FROM private_items
    WHERE user_id = ${user.id}
    ORDER BY created_at DESC
`;

console.table(result);

console.log("Private items seed: PASS");

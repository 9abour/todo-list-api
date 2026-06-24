import fs from "fs";
import path from "path";
import { client, connectDB } from "../config/db";

async function migrate() {
  await connectDB();

  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id SERIAL PRIMARY KEY,
      filename TEXT UNIQUE NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  const migrationsDir = path.join(__dirname, "../../db/migrations");

  const files = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".sql"))
    .sort();

  for (const file of files) {
    const checkResult = await client.query(
      "SELECT 1 FROM schema_migrations WHERE filename = $1",
      [file]
    );

    if (checkResult.rowCount && checkResult.rowCount > 0) {
      console.log(`⏭ Skipping ${file}, already applied`);
      continue;
    }

    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf-8");

    await client.query(sql);

    await client.query(
      "INSERT INTO schema_migrations (filename) VALUES ($1)",
      [file]
    );

    console.log(`✅ Applied ${file}`);
  }

  await client.end();
}

migrate().catch((error) => {
  console.error(error);
  process.exit(1);
});
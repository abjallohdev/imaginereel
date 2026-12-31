// Copies this project's data from one Supabase project to another.
//   npm run db:export   saves the old project's data into db-backup/
//   npm run db:import   builds the tables in the new project and loads that data
//   npm run db:files    copies the uploaded files
// Old project: SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local, OLD_DB_URL in .env.migrate.
// New project: NEW_DB_URL, NEW_SUPABASE_URL and NEW_SECRET_KEY in .env.migrate.
// Needs pg_dump and psql. The old project is only read.
import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const OUT = "db-backup";

const stop = (message) => {
  console.error(message);
  process.exit(1);
};

const need = (name) => {
  const value = process.env[name]?.trim();
  if (!value) stop(`${name} is empty. Fill it in (.env.migrate for OLD_DB_URL and NEW_*, .env.local for the old project).`);
  return value;
};

// The connection string is handed over as PG* variables, so the password never shows in the process list.
function connection(name) {
  const value = need(name);
  let url;
  try {
    url = new URL(value);
  } catch {
    stop(`${name} is not a valid connection string. Symbols in the password must be percent-encoded.`);
  }
  if (!url.password || /YOUR-PASSWORD/i.test(decodeURIComponent(url.password))) stop(`${name} still needs the database password.`);
  if (url.port === "6543") stop(`${name} is the Transaction pooler (port 6543). Use the Session pooler (port 5432).`);
  return {
    ...process.env,
    PGHOST: url.hostname,
    PGPORT: url.port || "5432",
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: url.pathname.slice(1) || "postgres",
    PGSSLMODE: url.searchParams.get("sslmode") || "require",
    PGOPTIONS: "-c client_min_messages=warning",
  };
}

const run = (tool, args, env) => {
  try {
    return execFileSync(tool, args, { env, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], maxBuffer: 1 << 28 });
  } catch (error) {
    stop(error.code === "ENOENT" ? `${tool} is not installed.` : `${tool} failed (see the message above).`);
  }
};

const psql = (env, args) => run("psql", ["--no-psqlrc", "--quiet", "--set", "ON_ERROR_STOP=1", ...args], env);

function exportData() {
  const env = connection("OLD_DB_URL");
  mkdirSync(OUT, { recursive: true, mode: 0o700 });
  chmodSync(OUT, 0o700);
  const dump = (file, args) => {
    run("pg_dump", ["--data-only", "--no-owner", "--no-privileges", `--file=${OUT}/${file}`, ...args], env);
    chmodSync(`${OUT}/${file}`, 0o600);
  };
  dump("auth.sql", ["--table=auth.users", "--table=auth.identities"]);
  dump("public.sql", ["--schema=public"]);
  writeFileSync(`${OUT}/source.txt`, need("SUPABASE_URL").replace(/\/+$/, ""));
  console.log(`Saved to ${OUT}/. It holds logins and private records: delete it once the move is checked.`);
}

function importData() {
  const env = connection("NEW_DB_URL");
  const old = process.env.OLD_DB_URL?.trim();
  if (old === process.env.NEW_DB_URL.trim()) stop("NEW_DB_URL is the same as OLD_DB_URL.");

  let source, data;
  try {
    source = readFileSync(`${OUT}/source.txt`, "utf8").trim();
    data = readFileSync(`${OUT}/public.sql`, "utf8");
  } catch {
    stop("Run npm run db:export first.");
  }
  const target = need("NEW_SUPABASE_URL").replace(/\/+$/, "");
  if (source === target) stop("NEW_SUPABASE_URL is the old project's address.");

  if (psql(env, ["--tuples-only", "--no-align", "--command", "select count(*) from auth.users"]).trim() !== "0")
    stop("The new project already has users, so nothing was changed. Import into an empty project.");

  console.log("Building tables, rules and storage buckets...");
  const later = readdirSync("supabase").filter((f) => /^\d+.*\.sql$/.test(f)).sort();
  for (const file of ["schema.sql", ...later]) psql(env, ["--file", `supabase/${file}`]);

  console.log("Loading data...");
  // Saved image addresses point at the old project; move them to the new one.
  writeFileSync(`${OUT}/public.new.sql`, data.replaceAll(`${source}/storage/`, `${target}/storage/`), { mode: 0o600 });
  // The SQL files add starter rows, which are cleared first so the old rows can take their place.
  writeFileSync(
    `${OUT}/clear.sql`,
    `do $$ declare t text; begin
  select string_agg(format('public.%I', tablename), ', ') into t from pg_tables where schemaname = 'public';
  execute 'truncate ' || t || ' cascade';
end $$;
`,
  );
  // One transaction: it all loads or none of it does. Replica mode keeps triggers from firing on copied rows.
  psql(env, [
    "--single-transaction",
    "--command", "set session_replication_role = replica",
    "--file", `${OUT}/clear.sql`,
    "--file", `${OUT}/auth.sql`,
    "--file", `${OUT}/public.new.sql`,
  ]);
  rmSync(`${OUT}/public.new.sql`);
  rmSync(`${OUT}/clear.sql`);
  console.log("Data loaded. Now run: npm run db:files");
}

async function copyFiles() {
  const from = need("SUPABASE_URL").replace(/\/+$/, "");
  const to = need("NEW_SUPABASE_URL").replace(/\/+$/, "");
  if (from === to) stop("Both addresses are the same project. Run this before changing .env.local.");
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const source = createClient(from, need("SUPABASE_SECRET_KEY"), options).storage;
  const target = createClient(to, need("NEW_SECRET_KEY"), options).storage;
  const check = ({ data, error }, what) => (error ? stop(`${what}: ${error.message}`) : data);

  async function* files(bucket, folder = "") {
    for (let offset = 0; ; offset += 100) {
      const page = check(await source.from(bucket).list(folder, { limit: 100, offset }), `List ${bucket}`);
      for (const item of page) {
        const path = folder ? `${folder}/${item.name}` : item.name;
        if (item.id) yield { path, type: item.metadata?.mimetype };
        else yield* files(bucket, path);
      }
      if (page.length < 100) return;
    }
  }

  const existing = new Set(check(await target.listBuckets(), "List new buckets").map((b) => b.name));
  let copied = 0;
  for (const bucket of check(await source.listBuckets(), "List old buckets")) {
    if (!existing.has(bucket.name)) {
      const { public: isPublic, file_size_limit: fileSizeLimit, allowed_mime_types: allowedMimeTypes } = bucket;
      check(await target.createBucket(bucket.name, { public: isPublic, fileSizeLimit, allowedMimeTypes }), `Create ${bucket.name}`);
    }
    for await (const { path, type } of files(bucket.name)) {
      const blob = check(await source.from(bucket.name).download(path), `Download ${bucket.name}/${path}`);
      check(await target.from(bucket.name).upload(path, blob, { contentType: type, upsert: true }), `Upload ${bucket.name}/${path}`);
      copied++;
    }
  }
  console.log(`Copied ${copied} file(s).`);
}

const task = { export: exportData, import: importData, files: copyFiles }[process.argv[2]];
if (!task) stop("Use: npm run db:export, db:import or db:files");
await task();

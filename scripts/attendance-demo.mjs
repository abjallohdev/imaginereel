// Demo staff for trying out attendance. It writes to whichever Supabase .env.local points at.
//
//   node --env-file=.env.local scripts/attendance-demo.mjs            create (or give new passwords)
//   node --env-file=.env.local scripts/attendance-demo.mjs --remove   delete them and their records
//
// Passwords are made up on the spot and only printed here: nothing saves them.
// It only ever touches the three demo emails below and the crew entries ending in "(demo)".
import { randomInt } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const PEOPLE = [
  { name: "Aminata (demo)", email: "demo.aminata@example.com", employment: "salaried" },
  { name: "Mohamed (demo)", email: "demo.mohamed@example.com", employment: "salaried" },
  { name: "Fatu (demo)", email: "demo.fatu@example.com", employment: "freelance" },
];

const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
if (!url || !key) {
  console.error("SUPABASE_URL and SUPABASE_SECRET_KEY are missing. Run with --env-file=.env.local");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

function check({ data, error }, doing) {
  if (error) {
    console.error(`Couldn’t ${doing}: ${error.message}`);
    process.exit(1);
  }
  return data;
}

function newPassword() {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const block = () => Array.from({ length: 5 }, () => alphabet[randomInt(alphabet.length)]).join("");
  return [block(), block(), block()].join("-");
}

async function demoUsers() {
  const found = new Map();
  for (let page = 1; ; page++) {
    const { users } = check(await db.auth.admin.listUsers({ page, perPage: 200 }), "list accounts");
    for (const u of users) if (PEOPLE.some((p) => p.email === u.email)) found.set(u.email, u.id);
    if (users.length < 200) return found;
  }
}

const crewNamed = async (name) => check(await db.from("crew").select("id").eq("name", name), "read the crew list");

async function create() {
  // Fails early, before anything is made, if 013-attendance.sql hasn't been run.
  check(await db.from("attendance_people").select("crew_id").limit(1), "reach the attendance tables");
  const users = await demoUsers();
  const lines = [];
  for (const person of PEOPLE) {
    const password = newPassword();
    let userId = users.get(person.email);
    if (userId) {
      check(await db.auth.admin.updateUserById(userId, { password }), `reset ${person.email}`);
    } else {
      const made = await db.auth.admin.createUser({
        email: person.email,
        password,
        email_confirm: true,
        user_metadata: { full_name: person.name },
      });
      userId = check(made, `create ${person.email}`).user.id;
    }
    let [crew] = await crewNamed(person.name);
    crew ??= check(await db.from("crew").insert({ name: person.name, job: "Demo" }).select("id"), "add to the crew list")[0];
    const linked = check(await db.from("attendance_people").select("crew_id").eq("user_id", userId), "read links");
    if (!linked.length) {
      check(
        await db.from("attendance_people").insert({ crew_id: crew.id, user_id: userId, employment: person.employment }),
        `link ${person.name}`,
      );
    }
    lines.push({ name: person.name, type: person.employment, email: person.email, password });
  }
  console.table(lines);
  console.log("Sign in with these on a phone after scanning the studio screen. Running this again makes new passwords.");
}

async function remove() {
  const users = await demoUsers();
  for (const person of PEOPLE) {
    const crew = await crewNamed(person.name);
    for (const { id } of crew) {
      check(await db.from("attendance_shifts").delete().eq("crew_id", id), "delete demo clock-ins");
    }
    // Deleting the account removes its attendance link too.
    if (users.has(person.email)) check(await db.auth.admin.deleteUser(users.get(person.email)), `delete ${person.email}`);
    for (const { id } of crew) check(await db.from("crew").delete().eq("id", id), `remove ${person.name} from the crew list`);
  }
  console.log("Demo accounts, their clock-ins and crew entries are removed. The activity log keeps its history.");
}

await (process.argv.includes("--remove") ? remove() : create());

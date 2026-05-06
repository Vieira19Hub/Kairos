import { getDbInstance } from "../src/lib/db/core";

async function main() {
  try {
    const db = getDbInstance();
    const users = db.prepare("SELECT * FROM admin_users").all();
    console.log(JSON.stringify(users, null, 2));
  } catch (err) {
    console.error("Error:", err);
  }
}

main();

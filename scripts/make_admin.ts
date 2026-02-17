import { db } from "../server/db";
import { users } from "@shared/schema";
import { eq } from "drizzle-orm";

async function main() {
  const email = process.argv[2];
  if (!email) {
    console.error("Please provide an email address as an argument.");
    process.exit(1);
  }

  console.log(`Promoting user with email ${email} to admin...`);

  const [updatedUser] = await db
    .update(users)
    .set({ role: "admin" })
    .where(eq(users.email, email))
    .returning();

  if (updatedUser) {
    console.log(`User ${updatedUser.email} is now an admin.`);
  } else {
    console.error(`User with email ${email} not found.`);
  }

  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

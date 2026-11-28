import { hash } from "bcryptjs";
import { z } from "zod";
import { prompt } from "./prompt";
import { email, password } from "../src/validators";
import { closePool, transaction } from "../src/lib/db";
import { lockAdministrators } from "../src/repositories/users";
import { bootstrapAdmin } from "../src/repositories/operators";

async function main() {
  const address = email.parse(
    process.env.ADMIN_EMAIL || (await prompt("Administrator email: ")),
  );
  const name = z
    .string()
    .trim()
    .min(1)
    .max(100)
    .parse(process.env.ADMIN_NAME || (await prompt("Administrator name: ")));
  const secret = password.parse(
    process.env.ADMIN_PASSWORD ||
      (await prompt("Password (hidden; 12+ characters): ", true)),
  );
  const passwordHash = await hash(secret, 12);
  await transaction(async (sql) => {
    await lockAdministrators(sql);
    await bootstrapAdmin(address, name, passwordHash, sql);
  });
  console.log(
    "Administrator created. Sign in with the email and password you supplied.",
  );
}

main()
  .catch(() => {
    console.error(
      "Administrator setup failed. Check input, migrations, and whether an active administrator already exists.",
    );
    process.exitCode = 1;
  })
  .finally(closePool);

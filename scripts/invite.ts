import { prompt } from "./prompt";
import { email } from "../src/validators";
import { randomToken, tokenHash } from "../src/lib/auth";
import { createInvite } from "../src/repositories/users";
import { appOrigin } from "../src/config/server";
import { closePool } from "../src/lib/db";

async function main() {
  const address = email.parse(
    process.env.INVITE_EMAIL || (await prompt("Invite email: ")),
  );
  const token = randomToken();
  await createInvite(address, tokenHash(token));
  console.log(
    "Share this one-time, seven-day invitation privately with its intended recipient:",
  );
  console.log(
    `${appOrigin()}/register#invitation=${token}&email=${encodeURIComponent(address)}`,
  );
}

main()
  .catch(() => {
    console.error(
      "Invitation creation failed. Check configuration and the email address.",
    );
    process.exitCode = 1;
  })
  .finally(closePool);

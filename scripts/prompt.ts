import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";

export async function prompt(label: string, secret = false): Promise<string> {
  if (!process.stdin.isTTY)
    throw new Error(
      "Run this command in an interactive terminal, or supply its documented environment variables.",
    );
  const output = secret
    ? new Writable({
        write(_chunk, _encoding, done) {
          done();
        },
      })
    : process.stdout;
  const readline = createInterface({
    input: process.stdin,
    output,
    terminal: true,
  });
  if (secret) process.stdout.write(label);
  try {
    return await readline.question(secret ? "" : label);
  } finally {
    readline.close();
    if (secret) process.stdout.write("\n");
  }
}

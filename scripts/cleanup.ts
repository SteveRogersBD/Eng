import { cleanupFiles } from "../src/services/papers";
import { closePool } from "../src/lib/db";

cleanupFiles()
  .then((result) =>
    console.log(
      `Removed ${result.removed} files; ${result.deferred} queued for retry.`,
    ),
  )
  .catch(() => {
    console.error(
      "Cleanup failed; check database and storage configuration. Pending jobs remain retryable.",
    );
    process.exitCode = 1;
  })
  .finally(closePool);

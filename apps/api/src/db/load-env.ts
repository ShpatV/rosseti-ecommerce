/**
 * Loads a .env file for command-line tools when one exists (local setup).
 * Uses Node's built-in loader, so production images need no dotenv package.
 * Variables already set in the environment win.
 */
try {
  process.loadEnvFile();
} catch {
  // No .env file: use the real environment.
}

const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");

/**
 * Load backend environment variables from config/config.env (primary) or .env fallback.
 */
function loadEnv() {
  const candidates = [
    path.resolve(__dirname, "../config/config.env"),
    path.resolve(__dirname, "../.env"),
  ];

  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      dotenv.config({ path: filePath });
      return filePath;
    }
  }
  return null;
}

module.exports = { loadEnv };

import { createInterface } from "node:readline/promises";
import process from "node:process";
import { connectDatabase, disconnectDatabase } from "../config/db.js";
import { validateServerConfig } from "../config/env.js";
import User from "../models/User.js";

function readHiddenPassword(prompt) {
  const input = process.stdin;
  if (!input.isTTY || typeof input.setRawMode !== "function") {
    throw new Error("Run npm run create-admin from an interactive VS Code terminal to enter the password securely.");
  }
  process.stdout.write(prompt);
  input.setRawMode(true);
  input.resume();
  return new Promise((resolve, reject) => {
    let password = "";
    const cleanup = () => {
      input.removeListener("data", onData);
      input.setRawMode(false);
      input.pause();
      process.stdout.write("\n");
    };
    const onData = chunk => {
      const character = chunk.toString("utf8");
      if (character === "\u0003") {
        cleanup();
        return reject(new Error("Admin setup cancelled."));
      }
      if (character === "\r" || character === "\n") {
        cleanup();
        return resolve(password);
      }
      if (character === "\u0008" || character === "\u007f") {
        password = password.slice(0, -1);
        return;
      }
      if (character >= " ") password += character;
    };
    input.on("data", onData);
  });
}

async function createAdmin() {
  const { mongoUri } = validateServerConfig();
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const fullName = (await prompt.question("Administrator full name: ")).trim();
    const email = (await prompt.question("Administrator email: ")).trim().toLowerCase();
    const phone = (await prompt.question("Administrator phone: ")).trim();
    prompt.close();

    const password = await readHiddenPassword("Administrator password (hidden): ");
    if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^\+?[0-9\s().-]{7,20}$/.test(phone)) {
      throw new Error("Enter a valid name, email address, and phone number.");
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      throw new Error("Password must be at least 8 characters and include a letter and a number.");
    }

    await connectDatabase(mongoUri);
    if (await User.exists({ email })) throw new Error("An account with this email already exists.");
    const administrator = await User.create({ fullName, email, phone, password, role: "Admin" });
    console.info(`Administrator account created: ${administrator.email}`);
  } finally {
    prompt.close();
    await disconnectDatabase();
  }
}

createAdmin().catch(error => {
  console.error(`Admin setup failed: ${error.message}`);
  process.exitCode = 1;
});

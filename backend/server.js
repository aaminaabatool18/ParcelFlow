require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { ObjectId } = require("mongodb");
const connectDB = require("./config/db");
const app = require("./app");

async function ensureAdminAccount() {
  const email = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || "");
  const jwtSecret = String(process.env.JWT_SECRET || "");

  if (!email || !password || !jwtSecret) {
    throw new Error(
      "Set ADMIN_EMAIL, ADMIN_PASSWORD and JWT_SECRET in the root .env file before starting Docker."
    );
  }

  if (password.length < 12) {
    throw new Error("ADMIN_PASSWORD must contain at least 12 characters.");
  }

  if (jwtSecret.length < 32) {
    throw new Error("JWT_SECRET must contain at least 32 characters.");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const admins = mongoose.connection.db.collection("admins");

  await admins.createIndex({ email: 1 }, { unique: true });
  await admins.updateOne(
    { email },
    {
      $set: {
        email,
        name: "ParcelFlow Administrator",
        passwordHash,
        updatedAt: new Date()
      },
      $setOnInsert: {
        _id: new ObjectId(),
        createdAt: new Date()
      }
    },
    { upsert: true }
  );

  console.log(`Administrator account ready: ${email}`);
}

const startServer = async () => {
  try {
    await connectDB();
    await ensureAdminAccount();

    app.locals.db = mongoose.connection.db;

    const PORT = process.env.PORT || 5000;
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();

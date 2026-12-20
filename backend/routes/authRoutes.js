const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const router = express.Router();

router.post("/login", async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Enter both your administrator email and password."
      });
    }

    const admin = await req.app.locals.db.collection("admins").findOne({ email });

    if (!admin || !(await bcrypt.compare(password, admin.passwordHash))) {
      return res.status(401).json({
        success: false,
        message: "Incorrect email or password."
      });
    }

    const token = jwt.sign(
      { email: admin.email },
      process.env.JWT_SECRET,
      { subject: admin._id.toString(), expiresIn: "8h" }
    );

    res.status(200).json({
      success: true,
      message: "Login successful.",
      data: {
        token,
        admin: { email: admin.email, name: admin.name || "Administrator" }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to log in right now."
    });
  }
});

module.exports = router;

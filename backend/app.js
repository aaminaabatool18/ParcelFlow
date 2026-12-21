const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const Parcel = require("./models/Parcel");
const authRoutes = require("./routes/authRoutes");
const authenticate = require("./middleware/authMiddleware");

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));

const DB_STATES = ["disconnected", "connected", "connecting", "disconnecting"];

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Parcel Tracking API is running",
    database: DB_STATES[mongoose.connection.readyState] || "unknown"
  });
});

app.use("/api/auth", authRoutes);

// Everything below this line requires a valid administrator token.
app.use("/api", authenticate);

app.get("/api/auth/me", (req, res) => {
  res.status(200).json({
    success: true,
    data: { email: req.admin.email, role: "admin" }
  });
});

app.get("/api/parcels", async (req, res) => {
  try {
    const parcels = await Parcel.find().lean();
    res.status(200).json({ success: true, count: parcels.length, data: parcels });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.get("/api/customers", async (req, res) => {
  try {
    const customers = await Parcel.db.collection("customers")
      .find({}).project({ name: 1, email: 1, phone: 1 }).toArray();
    res.status(200).json({ success: true, data: customers });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.get("/api/branches", async (req, res) => {
  try {
    const branches = await Parcel.db.collection("branches")
      .find({}).project({ name: 1, branchCode: 1, location: 1 }).toArray();
    res.status(200).json({ success: true, data: branches });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

const parcelRoutes = require("./routes/parcelRoutes");
app.use("/api/parcels", parcelRoutes);

app.get("/api/statistics", async (req, res) => {
  try {
    const [totalParcels, pending, pickedUp, inTransit, delivered] = await Promise.all([
      Parcel.countDocuments(),
      Parcel.countDocuments({ status: "Pending" }),
      Parcel.countDocuments({ status: "Picked Up" }),
      Parcel.countDocuments({ status: "In Transit" }),
      Parcel.countDocuments({ status: "Delivered" })
    ]);
    res.status(200).json({
      success: true,
      data: { totalParcels, pending, pickedUp, inTransit, delivered }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = app;
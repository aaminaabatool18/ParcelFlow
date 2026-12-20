
const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const Parcel = require("../models/Parcel");

// ======================================
// 1. Search parcel by tracking number
// ======================================

router.get("/:trackingNumber", async (req, res) => {
  try {
    const trackingNumber = req.params.trackingNumber
      .trim()
      .toUpperCase();

    const parcel = await Parcel.findOne({
      trackingNumber
    }).lean();

    if (!parcel) {
      return res.status(404).json({
        success: false,
        message: "Parcel not found"
      });
    }

    const db = mongoose.connection.db;
    const [sender, receiver, branch] = await Promise.all([
      db.collection("customers").findOne({ _id: parcel.senderId }, { projection: { name: 1, phone: 1 } }),
      db.collection("customers").findOne({ _id: parcel.receiverId }, { projection: { name: 1, phone: 1 } }),
      db.collection("branches").findOne({ _id: parcel.currentBranchId }, { projection: { name: 1, location: 1 } })
    ]);
    res.status(200).json({
      success: true,
      data: { ...parcel, sender, receiver, currentBranch: branch }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});


// ======================================
// 2. Register a new parcel
// ======================================

router.post("/", async (req, res) => {
  try {
    const {
      senderId, receiverId, senderName, senderPhone,
      receiverName, receiverPhone, currentBranchId,
      weight, category, description
    } = req.body;

    if (!currentBranchId || weight === undefined || !category) {
      return res.status(400).json({ success: false, message: "Please provide branch, weight and category." });
    }
    if (!mongoose.Types.ObjectId.isValid(currentBranchId)) {
      return res.status(400).json({ success: false, message: "Invalid branch ID." });
    }
    if (!Number.isFinite(Number(weight)) || Number(weight) <= 0) {
      return res.status(400).json({ success: false, message: "Weight must be a positive number." });
    }

    if (senderPhone && receiverPhone &&
        String(senderPhone).trim() === String(receiverPhone).trim()) {
      return res.status(400).json({
        success: false,
        message: "Sender and receiver must have different phone numbers."
      });
    }

    const db = mongoose.connection.db;
    const customers = db.collection("customers");
    const branches = db.collection("branches");

    async function resolveCustomer(id, name, phone, label) {
      if (id && mongoose.Types.ObjectId.isValid(id)) {
        const existing = await customers.findOne({ _id: new mongoose.Types.ObjectId(id) });
        if (existing) return existing;
      }
      const cleanName = String(name || "").trim();
      const cleanPhone = String(phone || "").trim();
      if (!cleanName || !cleanPhone) throw new Error(`${label} name and phone number are required.`);
      let customer = await customers.findOne({ phone: cleanPhone });
      if (!customer) {
        customer = { name: cleanName, phone: cleanPhone, createdAt: new Date() };
        const inserted = await customers.insertOne(customer);
        customer._id = inserted.insertedId;
      } else if (customer.name !== cleanName) {
        await customers.updateOne({ _id: customer._id }, { $set: { name: cleanName } });
        customer.name = cleanName;
      }
      return customer;
    }

    let sender, receiver;
    try {
      [sender, receiver] = await Promise.all([
        resolveCustomer(senderId, senderName, senderPhone, "Sender"),
        resolveCustomer(receiverId, receiverName, receiverPhone, "Receiver")
      ]);
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }

    if (String(sender._id) === String(receiver._id)) {
      return res.status(400).json({ success: false, message: "Sender and receiver must be different customers." });
    }

    const branch = await branches.findOne({ _id: new mongoose.Types.ObjectId(currentBranchId) });
    if (!branch) return res.status(404).json({ success: false, message: "Branch not found." });

    const lastParcel = await Parcel.findOne({ trackingNumber: /^PK\d+$/ }).sort({ trackingNumber: -1 });
    let nextNumber = lastParcel ? Number(lastParcel.trackingNumber.substring(2)) + 1 : 100001;
    let trackingNumber = `PK${nextNumber}`;
    while (await Parcel.exists({ trackingNumber })) {
      nextNumber += 1;
      trackingNumber = `PK${nextNumber}`;
    }

    const newParcel = await Parcel.create({
      trackingNumber,
      senderId: sender._id,
      receiverId: receiver._id,
      currentBranchId: branch._id,
      status: "Pending",
      parcelDetails: {
        weight: Number(weight),
        category: String(category).trim(),
        description: String(description || "").trim()
      },
      trackingHistory: [{
        status: "Registered",
        branchId: branch._id,
        branchNameSnapshot: branch.name,
        timestamp: new Date(),
        remarks: "Shipment registered"
      }]
    });

    res.status(201).json({ success: true, message: "Parcel registered successfully", data: newParcel });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.patch("/:trackingNumber/status", async (req, res) => {
  try {
    const trackingNumber = req.params.trackingNumber
      .trim()
      .toUpperCase();

    const { status, branchId, remarks } = req.body;

    const allowedStatuses = [
      "Pending",
      "Picked Up",
      "In Transit",
      "Delivered"
    ];

    // Validate status
    if (!status || !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid parcel status"
      });
    }

    // Validate branch ID
    if (!branchId || !mongoose.Types.ObjectId.isValid(branchId)) {
      return res.status(400).json({
        success: false,
        message: "A valid branch ID is required"
      });
    }

    // Find parcel
    const parcel = await Parcel.findOne({ trackingNumber });

    if (!parcel) {
      return res.status(404).json({
        success: false,
        message: "Parcel not found"
      });
    }

    // Find branch
    const branch = await mongoose.connection.db
      .collection("branches")
      .findOne({
        _id: new mongoose.Types.ObjectId(branchId)
      });

    if (!branch) {
      return res.status(404).json({
        success: false,
        message: "Branch not found"
      });
    }

    // Update current status and location
    parcel.status = status;
    parcel.currentBranchId = branch._id;

    // Add new tracking history entry
    parcel.trackingHistory.push({
      status: status,
      branchId: branch._id,
      branchNameSnapshot: branch.name,
      timestamp: new Date(),
      remarks: remarks || ""
    });

    await parcel.save();

    res.status(200).json({
      success: true,
      message: "Parcel status updated successfully",
      data: parcel
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// ======================================
// 4. Get parcel tracking history
// ======================================

router.get("/:trackingNumber/history", async (req, res) => {
  try {
    const trackingNumber = req.params.trackingNumber
      .trim()
      .toUpperCase();

    const parcel = await Parcel.findOne({
      trackingNumber
    }).lean();

    if (!parcel) {
      return res.status(404).json({
        success: false,
        message: "Parcel not found"
      });
    }

    const history = parcel.trackingHistory.sort(
      (a, b) => new Date(a.timestamp) - new Date(b.timestamp)
    );

    res.status(200).json({
      success: true,
      trackingNumber: parcel.trackingNumber,
      currentStatus: parcel.status,
      count: history.length,
      data: history
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

module.exports = router;

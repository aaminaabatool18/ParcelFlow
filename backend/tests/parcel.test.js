const mongoose = require("mongoose");
const os = require("os");
const bcrypt = require("bcryptjs");
const request = require("supertest");
const app = require("../app");
const Parcel = require("../models/Parcel");

jest.setTimeout(30000);
const TEST_URI = "mongodb://127.0.0.1:27017/ParcelTrackingTestDB";
const senderId = new mongoose.Types.ObjectId();
const receiverId = new mongoose.Types.ObjectId();
const branchId = new mongoose.Types.ObjectId();
let authToken;

beforeAll(async () => {
  process.env.JWT_SECRET = "test-secret-that-is-long-enough-for-jwt-testing";
  await mongoose.connect(TEST_URI, {
    serverSelectionTimeoutMS: 10000,
    runtimeAdapters: { os }
  });
  app.locals.db = mongoose.connection.db;
}, 30000);

beforeEach(async () => {
  await mongoose.connection.dropDatabase();
  const passwordHash = await bcrypt.hash("TestAdminPassword123!", 4);
  await mongoose.connection.db.collection("admins").insertOne({
    _id: new mongoose.Types.ObjectId(),
    email: "admin@test.local",
    passwordHash
  });
  await mongoose.connection.db.collection("customers").insertMany([
    { _id: senderId, name: "Test Sender", email: "sender@test.com", phone: "03000000001" },
    { _id: receiverId, name: "Test Receiver", email: "receiver@test.com", phone: "03000000002" }
  ]);
  await mongoose.connection.db.collection("branches").insertOne({
    _id: branchId,
    branchCode: "TEST01",
    name: "Test Branch",
    location: { city: "Abbottabad", country: "Pakistan" }
  });
  const login = await request(app).post("/api/auth/login").send({
    email: "admin@test.local",
    password: "TestAdminPassword123!"
  });
  authToken = login.body.data.token;
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}, 30000);

const authed = (method, url) => request(app)[method](url).set("Authorization", `Bearer ${authToken}`);

describe("ParcelFlow API and administrator authentication", () => {
  test("Health check is public", async () => {
    const response = await request(app).get("/api/health");
    expect(response.statusCode).toBe(200);
  });

  test("Administrator can log in", async () => {
    const response = await request(app).post("/api/auth/login").send({
      email: "admin@test.local", password: "TestAdminPassword123!"
    });
    expect(response.statusCode).toBe(200);
    expect(response.body.data.token).toBeDefined();
  });

  test("Invalid administrator credentials are rejected", async () => {
    const response = await request(app).post("/api/auth/login").send({
      email: "admin@test.local", password: "wrong-password"
    });
    expect(response.statusCode).toBe(401);
  });

  test("Protected statistics endpoint rejects requests without a token", async () => {
    const response = await request(app).get("/api/statistics");
    expect(response.statusCode).toBe(401);
  });

  test("Should register a new parcel using existing customer IDs", async () => {
    const response = await authed("post", "/api/parcels").send({
      senderId: senderId.toString(),
      receiverId: receiverId.toString(),
      currentBranchId: branchId.toString(),
      weight: 2, category: "Electronics", description: "Test package"
    });
    expect(response.statusCode).toBe(201);
    expect(response.body.data.trackingNumber).toBeDefined();
  });

  test("Should create new sender and receiver from entered names and phone numbers", async () => {
    const response = await authed("post", "/api/parcels").send({
      senderName: "New Sender", senderPhone: "03111111111",
      receiverName: "New Receiver", receiverPhone: "03222222222",
      currentBranchId: branchId.toString(),
      weight: 1.25, category: "Documents", description: "New customer test"
    });
    expect(response.statusCode).toBe(201);
    expect(await mongoose.connection.db.collection("customers").countDocuments()).toBe(4);
  });

  test("Should reject invalid parcel registration", async () => {
    const response = await authed("post", "/api/parcels").send({
      senderId: "invalid-id",
      receiverId: receiverId.toString(),
      currentBranchId: branchId.toString(),
      weight: 2, category: "Electronics"
    });
    expect(response.statusCode).toBe(400);
  });

  test("Should search for an existing parcel", async () => {
    const parcel = await Parcel.create({
      trackingNumber: "TEST1001", senderId, receiverId, currentBranchId: branchId,
      status: "Pending",
      parcelDetails: { weight: 2, category: "Electronics", description: "Test parcel" },
      trackingHistory: []
    });
    const response = await authed("get", `/api/parcels/${parcel.trackingNumber}`);
    expect(response.statusCode).toBe(200);
    expect(response.body.data.trackingNumber).toBe("TEST1001");
  });

  test("Should return 404 for an unknown tracking number", async () => {
    const response = await authed("get", "/api/parcels/UNKNOWN999");
    expect(response.statusCode).toBe(404);
  });

  test("Should update parcel delivery status", async () => {
    await Parcel.create({
      trackingNumber: "TEST1002", senderId, receiverId, currentBranchId: branchId,
      status: "Pending", parcelDetails: { weight: 1.5, category: "Documents" }, trackingHistory: []
    });
    const response = await authed("patch", "/api/parcels/TEST1002/status").send({
      status: "In Transit", branchId: branchId.toString(), remarks: "Test dispatch"
    });
    expect(response.statusCode).toBe(200);
  });

  test("Should retrieve tracking history", async () => {
    await Parcel.create({
      trackingNumber: "TEST1003", senderId, receiverId, currentBranchId: branchId,
      status: "Pending",
      parcelDetails: { weight: 1, category: "Documents" },
      trackingHistory: [{
        status: "Registered", branchId, branchNameSnapshot: "Test Branch",
        timestamp: new Date(), remarks: "Test registration"
      }]
    });
    const response = await authed("get", "/api/parcels/TEST1003/history");
    expect(response.statusCode).toBe(200);
    expect(response.body.count).toBe(1);
  });

  test("Should return delivery statistics", async () => {
    await Parcel.create({
      trackingNumber: "TEST1004", senderId, receiverId, currentBranchId: branchId,
      status: "Pending", parcelDetails: { weight: 1, category: "Documents" }, trackingHistory: []
    });
    const response = await authed("get", "/api/statistics");
    expect(response.statusCode).toBe(200);
    expect(response.body.data.totalParcels).toBe(1);
    expect(response.body.data.pending).toBe(1);
  });

  test("Health check reports that the database is connected", async () => {
    const response = await request(app).get("/api/health");
    expect(response.statusCode).toBe(200);
    expect(response.body.database).toBe("connected");
  });

  test("Should reject an unknown delivery status", async () => {
    await Parcel.create({
      trackingNumber: "TEST1005", senderId, receiverId, currentBranchId: branchId,
      status: "Pending", parcelDetails: { weight: 1, category: "Documents" }, trackingHistory: []
    });
    const response = await authed("patch", "/api/parcels/TEST1005/status").send({
      status: "Lost", branchId: branchId.toString()
    });
    expect(response.statusCode).toBe(400);
  });

  test("Should reject a parcel with zero weight", async () => {
    const response = await authed("post", "/api/parcels").send({
      senderId: senderId.toString(),
      receiverId: receiverId.toString(),
      currentBranchId: branchId.toString(),
      weight: 0, category: "Documents"
    });
    expect(response.statusCode).toBe(400);
  });

  test("Database rejects a parcel with an invalid status", async () => {
    await expect(Parcel.create({
      trackingNumber: "TEST1006", senderId, receiverId, currentBranchId: branchId,
      status: "Lost", parcelDetails: { weight: 1, category: "Documents" }, trackingHistory: []
    })).rejects.toThrow();
  });
});

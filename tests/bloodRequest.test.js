import request from "supertest";
import app from "../app.js";
import BloodRequest from "../models/BloodRequest.js";
import Donation from "../models/Donation.js";
import Donor from "../models/Donor.js";
import { createAdmin } from "./helpers.js";
import { bearer, registerAccount } from "./helpers.js";

async function createMatchingDonor() {
  const { response } = await registerAccount({ role: "Donor", email: "match@example.test" });
  const token = response.body.data.token;
  await request(app).post("/api/donors/profile").set(bearer(token)).send({
    bloodGroup: "O-", age: 30, weightKg: 70, city: "Coimbatore", availability: true,
  }).expect(201);
  return token;
}

async function createRequest(token, values = {}) {
  return request(app).post("/api/requests").set(bearer(token)).send({
    patientName: "Patient Example",
    bloodGroup: "O+",
    units: 2,
    hospitalName: "City Care Hospital",
    location: "Coimbatore",
    contactNumber: "+1 555 111 2222",
    priority: "Critical",
    ...values,
  });
}

describe("blood request APIs", () => {
  test("validates request inputs and notifies compatible donors", async () => {
    const donorToken = await createMatchingDonor();
    const { response: patient } = await registerAccount();
    const invalid = await createRequest(patient.body.data.token, { units: -1 });
    expect(invalid.status).toBe(422);
    const created = await createRequest(patient.body.data.token);
    expect(created.status).toBe(201);
    expect(created.body.data.request.matchedDonors).toHaveLength(1);
    const notifications = await request(app).get("/api/notifications/unread").set(bearer(donorToken));
    expect(notifications.status).toBe(200);
    expect(notifications.body.data).toHaveLength(1);
  });

  test("accepts a matching request without completing it and records response notifications", async () => {
    const donorToken = await createMatchingDonor();
    const { response: patient } = await registerAccount();
    const created = await createRequest(patient.body.data.token);
    const requestId = created.body.data.request.requestId;
    const accepted = await request(app).post(`/api/requests/${requestId}/accept`).set(bearer(donorToken));
    expect(accepted.status).toBe(200);
    expect(accepted.body.data.request.status).toBe("Donor accepted");
    const stored = await BloodRequest.findOne({ requestId });
    expect(stored.status).not.toBe("Completed");
    expect(stored.acceptedDonors[0].status).toBe("Accepted");
    expect((await request(app).get("/api/notifications/unread").set(bearer(patient.body.data.token))).body.data.length).toBe(1);
  });

  test("prevents unauthorized tracking and rejects duplicate donor responses", async () => {
    const donorToken = await createMatchingDonor();
    const { response: patient } = await registerAccount();
    const { response: stranger } = await registerAccount({ email: "stranger@example.test" });
    const created = await createRequest(patient.body.data.token);
    const requestId = created.body.data.request.requestId;
    expect((await request(app).get(`/api/requests/${requestId}`).set(bearer(stranger.body.data.token))).status).toBe(403);
    await request(app).post(`/api/requests/${requestId}/accept`).set(bearer(donorToken)).expect(200);
    const duplicate = await request(app).post(`/api/requests/${requestId}/accept`).set(bearer(donorToken));
    expect(duplicate.status).toBe(409);
  });

  test("prevents completing a request before a donor accepts", async () => {
    const { response: patient } = await registerAccount();
    const { token: adminToken } = await createAdmin();
    const created = await createRequest(patient.body.data.token);
    expect(created.status).toBe(201);
    const requestId = created.body.data.request.requestId;
    const conflict = await request(app).patch(`/api/requests/${requestId}/status`).set(bearer(adminToken)).send({ status: "Completed" });
    expect(conflict.status).toBe(409);
  });

  test("records donation history only when an accepted request is completed", async () => {
    const donorToken = await createMatchingDonor();
    const { response: patient } = await registerAccount();
    const created = await createRequest(patient.body.data.token);
    const requestId = created.body.data.request.requestId;
    await request(app).post(`/api/requests/${requestId}/accept`).set(bearer(donorToken)).expect(200);
    const { token: adminToken } = await createAdmin();
    const completed = await request(app).patch(`/api/requests/${requestId}/status`).set(bearer(adminToken)).send({ status: "Completed" });
    expect(completed.status).toBe(200);
    expect(completed.body.data.request.status).toBe("Completed");
    expect(await Donation.countDocuments({ status: "Completed" })).toBe(1);
    const donor = await Donor.findOne({ user: (await request(app).get("/api/auth/me").set(bearer(donorToken))).body.data.user._id });
    expect(donor.availability).toBe(false);
  });
});

import request from "supertest";
import app from "../app.js";
import Hospital from "../models/Hospital.js";
import { bearer, createAdmin, registerAccount } from "./helpers.js";

describe("admin and organization authorization", () => {
  test("restricts admin APIs to administrators", async () => {
    const { response: patient } = await registerAccount();
    const forbidden = await request(app).get("/api/admin/dashboard").set(bearer(patient.body.data.token));
    expect(forbidden.status).toBe(403);
    const { token } = await createAdmin();
    const dashboard = await request(app).get("/api/admin/dashboard").set(bearer(token));
    expect(dashboard.status).toBe(200);
    expect(dashboard.body.data.totalUsers).toBe(2);
  });

  test("requires hospital verification and notifies the hospital when reviewed", async () => {
    const { response: registered } = await registerAccount({ role: "Hospital", email: "hospital@example.test" });
    const hospitalToken = registered.body.data.token;
    const created = await request(app).post("/api/hospitals/register").set(bearer(hospitalToken)).send({
      hospitalName: "North Hospital",
      registrationNumber: "HOSP-001",
      address: "1 Main Street",
      city: "Coimbatore",
      contactNumber: "+1 555 987 6543",
      email: "contact@north.example.test",
      verificationStatus: "Verified",
    });
    expect(created.status).toBe(201);
    expect(created.body.data.hospital.verificationStatus).toBe("Pending");
    expect((await request(app).get("/api/hospitals/dashboard").set(bearer(hospitalToken))).status).toBe(403);

    const { token: adminToken } = await createAdmin();
    const approval = await request(app).patch(`/api/admin/hospitals/${created.body.data.hospital._id}/verify`)
      .set(bearer(adminToken)).send({ status: "Verified" });
    expect(approval.status).toBe(200);
    expect((await request(app).get("/api/hospitals/dashboard").set(bearer(hospitalToken))).status).toBe(200);
    expect((await request(app).get("/api/notifications").set(bearer(hospitalToken))).body.data).toHaveLength(1);
  });

  test("lets administrators block accounts and rejects invalid verification statuses", async () => {
    const { response: registered } = await registerAccount();
    const { token: adminToken } = await createAdmin();
    const blocked = await request(app).patch(`/api/admin/users/${registered.body.data.user._id}/status`)
      .set(bearer(adminToken)).send({ status: "Blocked" });
    expect(blocked.status).toBe(200);
    const oldToken = await request(app).get("/api/auth/me").set(bearer(registered.body.data.token));
    expect(oldToken.status).toBe(401);
    const invalid = await request(app).patch(`/api/admin/hospitals/${new Hospital()._id}/verify`)
      .set(bearer(adminToken)).send({ status: "Pending" });
    expect(invalid.status).toBe(422);
  });
});

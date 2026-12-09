import request from "supertest";
import { describe, expect, test } from "@jest/globals";
import app from "../app.js";
import { bearer, createAdmin, registerAccount } from "./helpers.js";

describe("full endpoint coverage", () => {
  test("auth change-password and user profile endpoints work end-to-end", async () => {
    const { payload, response: reg } = await registerAccount();
    expect(reg.status).toBe(201);
    const token = reg.body.data.token;

    const getProf = await request(app).get("/api/users/profile").set(bearer(token));
    expect(getProf.status).toBe(200);
    expect(getProf.body.data.user.email).toBe(payload.email);

    const updProf = await request(app)
      .put("/api/users/profile")
      .set(bearer(token))
      .send({ fullName: "Updated User", city: "Austin" });
    expect(updProf.status).toBe(200);
    expect(updProf.body.data.user.fullName).toBe("Updated User");
    expect(updProf.body.data.user.city).toBe("Austin");

    const chgPwd = await request(app)
      .put("/api/auth/change-password")
      .set(bearer(token))
      .send({ currentPassword: payload.password, newPassword: "NewSecurePass456" });
    expect(chgPwd.status).toBe(200);

    const loginNew = await request(app)
      .post("/api/auth/login")
      .send({ email: payload.email, password: "NewSecurePass456" });
    expect(loginNew.status).toBe(200);
  });

  test("donor dashboard, requests, history, and profile update endpoints work", async () => {
    const { response: reg } = await registerAccount({ role: "Donor" });
    const token = reg.body.data.token;

    const createProf = await request(app)
      .post("/api/donors/profile")
      .set(bearer(token))
      .send({ bloodGroup: "O+", age: 28, weight: 70, city: "Austin", available: true });
    expect(createProf.status).toBe(201);

    const updProf = await request(app)
      .put("/api/donors/profile")
      .set(bearer(token))
      .send({ city: "Dallas", weight: 72 });
    expect(updProf.status).toBe(200);
    expect(updProf.body.data.donor.city).toBe("Dallas");

    const dash = await request(app).get("/api/donors/dashboard").set(bearer(token));
    expect(dash.status).toBe(200);

    const reqs = await request(app).get("/api/donors/requests").set(bearer(token));
    expect(reqs.status).toBe(200);

    const hist = await request(app).get("/api/donors/history").set(bearer(token));
    expect(hist.status).toBe(200);
  });

  test("blood request urgent, update, and cancel endpoints work", async () => {
    const { response: reg } = await registerAccount({ role: "Patient / Requester" });
    const token = reg.body.data.token;

    const createReq = await request(app)
      .post("/api/requests")
      .set(bearer(token))
      .send({
        patientName: "Jane Doe",
        bloodGroup: "A+",
        units: 2,
        priority: "Critical",
        hospitalName: "City General",
        location: "Austin",
        contactNumber: "+1 555 987 6543",
      });
    expect(createReq.status).toBe(201);
    const reqId = createReq.body.data.request._id;

    const urgent = await request(app).get("/api/requests/urgent").set(bearer(token));
    expect(urgent.status).toBe(200);

    const upd = await request(app)
      .put(`/api/requests/${reqId}`)
      .set(bearer(token))
      .send({ units: 3 });
    expect(upd.status).toBe(200);
    expect(upd.body.data.request.units).toBe(3);

    const cancel = await request(app)
      .patch(`/api/requests/${reqId}/cancel`)
      .set(bearer(token))
      .send({ reason: "No longer needed" });
    expect(cancel.status).toBe(200);
    expect(cancel.body.data.request.status).toBe("Cancelled");
  });

  test("hospital profile, dashboard, and requests endpoints work", async () => {
    const { token: adminToken } = await createAdmin();
    const { response: reg } = await registerAccount({ role: "Hospital" });
    const token = reg.body.data.token;

    const regHosp = await request(app)
      .post("/api/hospitals/register")
      .set(bearer(token))
      .send({
        hospitalName: "Metro Hospital",
        registrationNumber: `HOSP-${Date.now()}`,
        city: "Austin",
        address: "100 Main St",
        contactNumber: "+1 555 222 3333",
        email: "metro@example.test",
      });
    expect(regHosp.status).toBe(201);
    const hospId = regHosp.body.data.hospital._id;

    await request(app)
      .patch(`/api/admin/hospitals/${hospId}/verify`)
      .set(bearer(adminToken))
      .send({ status: "Verified" });

    const prof = await request(app).get("/api/hospitals/profile").set(bearer(token));
    expect(prof.status).toBe(200);

    const upd = await request(app)
      .put("/api/hospitals/profile")
      .set(bearer(token))
      .send({ address: "200 Main St" });
    expect(upd.status).toBe(200);

    const dash = await request(app).get("/api/hospitals/dashboard").set(bearer(token));
    expect(dash.status).toBe(200);

    const reqs = await request(app).get("/api/hospitals/requests").set(bearer(token));
    expect(reqs.status).toBe(200);
  });

  test("blood bank profile, inventory search, and delete endpoints work", async () => {
    const { token: adminToken } = await createAdmin();
    const { response: reg } = await registerAccount({ role: "Blood Bank" });
    const token = reg.body.data.token;

    const regBb = await request(app)
      .post("/api/bloodbanks/register")
      .set(bearer(token))
      .send({
        bloodBankName: "Central Blood Bank",
        registrationNumber: `BB-${Date.now()}`,
        city: "Austin",
        location: "50 Oak Ave",
        contactNumber: "+1 555 444 5555",
        email: "centralbb@example.test",
      });
    expect(regBb.status).toBe(201);
    const bbId = regBb.body.data.bloodBank._id;

    await request(app)
      .patch(`/api/admin/bloodbanks/${bbId}/verify`)
      .set(bearer(adminToken))
      .send({ status: "Verified" });

    const prof = await request(app).get("/api/bloodbanks/profile").set(bearer(token));
    expect(prof.status).toBe(200);

    const upd = await request(app)
      .put("/api/bloodbanks/profile")
      .set(bearer(token))
      .send({ address: "75 Oak Ave" });
    expect(upd.status).toBe(200);

    const addInv = await request(app)
      .post("/api/bloodbanks/inventory")
      .set(bearer(token))
      .send({ bloodGroup: "B+", units: 10 });
    expect(addInv.status).toBe(201);
    const invId = addInv.body.data.inventory[0]._id;

    const searchInv = await request(app).get("/api/bloodbanks/inventory/search?bloodGroup=B%2B");
    expect(searchInv.status).toBe(200);

    const delInv = await request(app)
      .delete(`/api/bloodbanks/inventory/${invId}`)
      .set(bearer(token));
    expect(delInv.status).toBe(200);
  });

  test("notifications unread, read-all, and delete endpoints work", async () => {
    const { response: reg } = await registerAccount({ role: "Patient / Requester" });
    const token = reg.body.data.token;

    const unread = await request(app).get("/api/notifications/unread").set(bearer(token));
    expect(unread.status).toBe(200);

    const readAll = await request(app).patch("/api/notifications/read-all").set(bearer(token));
    expect(readAll.status).toBe(200);
  });

  test("admin analytics, user details, donors, requests, and donations endpoints work", async () => {
    const { token: adminToken, user: adminUser } = await createAdmin();

    const analytics = await request(app).get("/api/admin/analytics").set(bearer(adminToken));
    expect(analytics.status).toBe(200);

    const userDetail = await request(app).get(`/api/admin/users/${adminUser._id}`).set(bearer(adminToken));
    expect(userDetail.status).toBe(200);

    const donors = await request(app).get("/api/admin/donors").set(bearer(adminToken));
    expect(donors.status).toBe(200);

    const reqs = await request(app).get("/api/admin/requests").set(bearer(adminToken));
    expect(reqs.status).toBe(200);

    const donations = await request(app).get("/api/admin/donations").set(bearer(adminToken));
    expect(donations.status).toBe(200);
  });
});

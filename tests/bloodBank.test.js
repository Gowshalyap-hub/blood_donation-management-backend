import request from "supertest";
import app from "../app.js";
import { bearer, createAdmin, registerAccount } from "./helpers.js";

describe("blood bank inventory APIs", () => {
  test("requires verification before inventory changes and validates stock values", async () => {
    const { response: registered } = await registerAccount({ role: "Blood Bank", email: "bank@example.test" });
    const bankToken = registered.body.data.token;
    const registration = await request(app).post("/api/bloodbanks/register").set(bearer(bankToken)).send({
      bloodBankName: "Community Blood Bank",
      registrationNumber: "BANK-001",
      location: "1 Main Street",
      city: "Coimbatore",
      contactNumber: "+1 555 333 4444",
      email: "bank-contact@example.test",
      verificationStatus: "Verified",
    });
    expect(registration.status).toBe(201);
    expect(registration.body.data.bloodBank.verificationStatus).toBe("Pending");
    expect((await request(app).post("/api/bloodbanks/inventory").set(bearer(bankToken)).send({ bloodGroup: "O+", units: 5 })).status).toBe(403);

    const { token: adminToken } = await createAdmin();
    await request(app).patch(`/api/admin/bloodbanks/${registration.body.data.bloodBank._id}/verify`)
      .set(bearer(adminToken)).send({ status: "Verified" }).expect(200);
    const added = await request(app).post("/api/bloodbanks/inventory").set(bearer(bankToken)).send({ bloodGroup: "O+", units: 5 });
    expect(added.status).toBe(201);
    const inventoryItem = added.body.data.inventory[0];
    const updated = await request(app).put(`/api/bloodbanks/inventory/${inventoryItem._id}`).set(bearer(bankToken)).send({ units: 2 });
    expect(updated.status).toBe(200);
    const invalid = await request(app).put(`/api/bloodbanks/inventory/${inventoryItem._id}`).set(bearer(bankToken)).send({ units: -1 });
    expect(invalid.status).toBe(422);
    const publicSearch = await request(app).get("/api/bloodbanks/inventory/search?city=Coimbatore&bloodGroup=O%2B");
    expect(publicSearch.status).toBe(200);
    expect(publicSearch.body.data[0].inventory[0].units).toBe(2);
  });
});

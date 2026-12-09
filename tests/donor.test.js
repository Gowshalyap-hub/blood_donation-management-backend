import request from "supertest";
import app from "../app.js";
import { bearer, registerAccount } from "./helpers.js";

async function createDonor() {
  const { response: registered } = await registerAccount({ role: "Donor", fullName: "Eligible Donor", email: "donor@example.test" });
  const token = registered.body.data.token;
  const profile = await request(app).post("/api/donors/profile").set(bearer(token)).send({
    bloodGroup: "O+", age: 28, gender: "Other", weightKg: 65, city: "Coimbatore", availability: true,
  });
  return { token, profile };
}

describe("donor APIs", () => {
  test("creates eligible donor profile and filters public donor search without leaking contact details", async () => {
    const { profile } = await createDonor();
    expect(profile.status).toBe(201);
    expect(profile.body.data.donor.eligibilityStatus).toBe("Eligible");
    const search = await request(app).get("/api/donors/search?recipientBloodGroup=AB%2B&city=Coimbatore");
    expect(search.status).toBe(200);
    expect(search.body.data).toHaveLength(1);
    expect(search.body.data[0].bloodGroup).toBe("O+");
    expect(search.body.data[0].phone).toBeUndefined();
    expect(search.body.meta.total).toBe(1);
  });

  test("prevents unavailable or ineligible donors from being listed as available", async () => {
    const { token } = await createDonor();
    const unavailable = await request(app).patch("/api/donors/availability").set(bearer(token)).send({ available: false });
    expect(unavailable.status).toBe(200);
    expect((await request(app).get("/api/donors/search")).body.data).toHaveLength(0);
    const enabled = await request(app).patch("/api/donors/availability").set(bearer(token)).send({ available: true });
    expect(enabled.status).toBe(200);
  });

  test("rejects availability for an ineligible donor", async () => {
    const { response: registered } = await registerAccount({ role: "Donor", email: "underage@example.test" });
    const token = registered.body.data.token;
    await request(app).post("/api/donors/profile").set(bearer(token)).send({
      bloodGroup: "A+", age: 17, weightKg: 62, city: "Chennai",
    }).expect(201);
    const result = await request(app).patch("/api/donors/availability").set(bearer(token)).send({ available: true });
    expect(result.status).toBe(422);
  });

  test("does not allow a donor to create a second profile", async () => {
    const { token } = await createDonor();
    const duplicate = await request(app).post("/api/donors/profile").set(bearer(token)).send({ bloodGroup: "O+" });
    expect(duplicate.status).toBe(409);
  });
});

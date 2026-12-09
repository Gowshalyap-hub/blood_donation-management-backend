import request from "supertest";
import app from "../app.js";
import { bearer, registerAccount } from "./helpers.js";

describe("optional Cloudinary profile image integration", () => {
  test("returns clear configuration guidance only when an image upload is requested", async () => {
    const { response: registered } = await registerAccount();
    const previousValues = {
      CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
      CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY,
      CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET,
    };
    delete process.env.CLOUDINARY_CLOUD_NAME;
    delete process.env.CLOUDINARY_API_KEY;
    delete process.env.CLOUDINARY_API_SECRET;
    try {
      const upload = await request(app).post("/api/users/profile-image").set(bearer(registered.body.data.token))
        .attach("image", Buffer.from("89504e470d0a1a0a0000000d49484452", "hex"), { filename: "profile.png", contentType: "image/png" });
      expect(upload.status).toBe(503);
      expect(upload.body.message).toContain("CLOUDINARY_CLOUD_NAME");
      const health = await request(app).get("/api/health");
      expect(health.status).toBe(200);
    } finally {
      for (const [name, value] of Object.entries(previousValues)) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    }
  });
});

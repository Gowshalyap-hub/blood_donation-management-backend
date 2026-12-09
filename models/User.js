import mongoose from "mongoose";
import bcrypt from "bcryptjs";

export const USER_ROLES = ["Donor", "Patient / Requester", "Hospital", "Blood Bank", "Admin"];

const userSchema = new mongoose.Schema({
  fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  phone: { type: String, required: true, trim: true, match: /^\+?[0-9\s().-]{7,20}$/ },
  password: { type: String, required: true, minlength: 8, select: false },
  role: { type: String, required: true, enum: USER_ROLES },
  city: { type: String, trim: true, maxlength: 100 },
  address: { type: String, trim: true, maxlength: 300 },
  profileImage: {
    url: { type: String, default: "" },
    publicId: { type: String, default: "" },
  },
  accountStatus: { type: String, enum: ["Active", "Blocked"], default: "Active", index: true },
  tokenVersion: { type: Number, default: 0, select: false },
}, {
  timestamps: true,
  toJSON: {
    transform(_document, returned) {
      delete returned.password;
      delete returned.tokenVersion;
      delete returned.__v;
      return returned;
    },
  },
});

userSchema.pre("save", async function hashPassword() {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, 12);
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

const User = mongoose.models.User || mongoose.model("User", userSchema);
export default User;

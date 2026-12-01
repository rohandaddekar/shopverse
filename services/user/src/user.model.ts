import mongoose, { Schema } from "mongoose";

// Sub-documents keep their own _id → an address can be edited/deleted by id later.
const addressSchema = new Schema({
  label: { type: String, required: true, trim: true, maxlength: 50 },
  line1: { type: String, required: true, trim: true, maxlength: 200 },
  city: { type: String, required: true, trim: true, maxlength: 100 },
  state: { type: String, required: true, trim: true, maxlength: 100 },
  pincode: { type: String, required: true, match: /^\d{6}$/ },
  phone: { type: String, required: true, match: /^[6-9]\d{9}$/ },
  isDefault: { type: Boolean, default: false },
});

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    // select: false → NOT returned by queries unless asked with "+passwordHash".
    // Safety net: forgetting to strip it can't leak it.
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ["customer", "admin", "seller"],
      default: "customer",
    },
    addresses: { type: [addressSchema], default: [] },
  },
  { timestamps: true },
);

export const UserModel = mongoose.model("User", userSchema);

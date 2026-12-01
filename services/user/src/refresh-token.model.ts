import mongoose, { Schema } from "mongoose";

const refreshTokenSchema = new Schema(
  {
    // Same database → ObjectId reference.
    userId: { type: Schema.Types.ObjectId, required: true },
    // SHA-256 of the token. The raw token only ever exists in the user's cookie.
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// TTL index: MongoDB deletes the document once expiresAt has passed
// (a background job runs about every 60s — so the service still checks expiry itself).
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// 3rd argument = collection name (otherwise Mongoose would use "refreshtokens").
export const RefreshTokenModel = mongoose.model(
  "RefreshToken",
  refreshTokenSchema,
  "refreshTokens",
);

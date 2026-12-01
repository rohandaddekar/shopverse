import { RefreshTokenModel } from "@/refresh-token.model.js";

export type StoredRefreshToken = { userId: string; expiresAt: string };

export async function saveRefreshToken(input: {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
}): Promise<void> {
  await RefreshTokenModel.create(input);
}

// Find AND delete in one atomic operation → a token can be used only once,
// even if two refresh requests arrive at the same moment.
export async function consumeRefreshToken(
  tokenHash: string,
): Promise<StoredRefreshToken | null> {
  const row = await RefreshTokenModel.findOneAndDelete({ tokenHash })
    .lean()
    .exec();

  return row
    ? { userId: row.userId.toString(), expiresAt: row.expiresAt.toISOString() }
    : null;
}

export async function deleteRefreshToken(tokenHash: string): Promise<void> {
  await RefreshTokenModel.deleteOne({ tokenHash }).exec();
}

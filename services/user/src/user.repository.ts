import { ConflictError } from "@shopverse/errors";
import type { PublicUser } from "@shopverse/shared-types";
import mongoose from "mongoose";

import { UserModel } from "@/user.model.js";

function isDuplicateKeyError(error: unknown): boolean {
  return (
    error instanceof mongoose.mongo.MongoServerError && error.code === 11000
  );
}

type UserRow = mongoose.InferSchemaType<typeof UserModel.schema> & {
  _id: mongoose.Types.ObjectId;
};

// Internal input type: contains the hash, so it never leaves this service.
type NewUser = { name: string; email: string; passwordHash: string };

// DB shape → API shape. passwordHash is deliberately NOT mapped.
function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row._id.toString(),
    name: row.name,
    email: row.email,
    role: row.role,
  };
}

export async function createUser(input: NewUser): Promise<PublicUser> {
  try {
    const doc = await UserModel.create(input);
    return toPublicUser(doc.toObject());
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new ConflictError("Email is already registered");
    }
    throw error;
  }
}

export async function findUserById(id: string): Promise<PublicUser | null> {
  const row = await UserModel.findById(id).lean().exec();
  return row ? toPublicUser(row) : null;
}

// The ONLY function that returns the password hash — used by login only.
export async function findUserCredentialsByEmail(
  email: string,
): Promise<{ user: PublicUser; passwordHash: string } | null> {
  const row = await UserModel.findOne({ email })
    .select("+passwordHash")
    .lean()
    .exec();

  return row
    ? { user: toPublicUser(row), passwordHash: row.passwordHash }
    : null;
}

import { MongoClient } from "mongodb";
import type { GoogleUser } from "./auth-session";

let connection: Promise<MongoClient> | undefined;

export async function parentRegistrations(parent: GoogleUser) {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Missing registration database configuration");
  connection ??= new MongoClient(uri, { serverSelectionTimeoutMS: 5000, maxPoolSize: 5 }).connect().catch(error => {
    connection = undefined;
    throw error;
  });
  const db = (await connection).db();
  const account = await db.collection("users").findOne({ googleId: parent.sub }, { projection: { _id: 1 } });
  const legacy = { userId: null, guardianEmail: parent.email };
  return db.collection("participants").find(account ? { $or: [{ userId: account._id }, legacy] } : legacy)
    .collation({ locale: "en", strength: 2 })
    .sort({ createdAt: -1 }).toArray();
}

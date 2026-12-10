import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;
const databaseName = process.env.MONGODB_DB;

if (!uri || !databaseName) {
  throw new Error("MONGODB_URI and MONGODB_DB are required");
}

const globalMongo = globalThis as typeof globalThis & { mongoClient?: MongoClient };
export const mongoClient = globalMongo.mongoClient ?? new MongoClient(uri);
if (process.env.NODE_ENV !== "production") globalMongo.mongoClient = mongoClient;
export const db = mongoClient.db(databaseName);

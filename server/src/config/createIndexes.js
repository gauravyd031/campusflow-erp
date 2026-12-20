import { pathToFileURL } from "node:url";
import {
  connectDatabase,
  disconnectDatabase
} from "./database.js";
import { models } from "../models/index.js";

export async function createDatabaseIndexes() {
  const results = [];

  for (const model of models) {
    await model.createIndexes();

    const indexes = await model.collection.indexes();

    results.push({
      model: model.modelName,
      collection: model.collection.name,
      indexes: indexes.length
    });
  }

  return results;
}

async function main() {
  try {
    await connectDatabase();

    const results = await createDatabaseIndexes();

    console.table(results);

    console.log("Database indexes created successfully.");
  } catch (error) {
    console.error("Database index creation failed.", error.message);

    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await main();
}

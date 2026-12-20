import {
  connectDatabase,
  disconnectDatabase,
  pingDatabase,
  getDatabaseStatus
} from "./database.js";
import { models } from "../models/index.js";
import { createDatabaseIndexes } from "./createIndexes.js";
import { isProduction } from "./env.js";

async function main() {
  try {
    const connection = await connectDatabase();

    const healthy = await pingDatabase();

    if (!healthy) {
      throw new Error("Database ping failed");
    }

    if (!isProduction) {
      await createDatabaseIndexes();
    }

    const collections = await connection.db
      .listCollections({}, { nameOnly: true })
      .toArray();

    const existingCollections = new Set(
      collections.map(({ name }) => name)
    );

    const results = [];

    let missingIndexes = false;

    for (const model of models) {
      const exists = existingCollections.has(model.collection.name);

      const indexes = exists
        ? await model.collection.indexes()
        : [];

      const difference = exists
        ? await model.diffIndexes()
        : {
            toCreate: model.schema.indexes().map(([keys]) => keys)
          };

      if (!exists || difference.toCreate.length > 0) {
        missingIndexes = true;
      }

      results.push({
        model: model.modelName,
        collection: model.collection.name,
        documents: exists
          ? await model.estimatedDocumentCount()
          : 0,
        indexes: indexes.length,
        missingIndexes: difference.toCreate.length,
        available: exists
      });
    }

    console.table({
      Database: connection.name,
      Status: getDatabaseStatus(),
      Ping: healthy ? "Healthy" : "Failed"
    });

    console.table(results);

    if (missingIndexes) {
      throw new Error(
        "Missing collections or indexes detected. Run npm run db:indexes."
      );
    }

    console.log("Database verification completed successfully.");
  } catch (error) {
    console.error("Database verification failed.", error.message);

    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
}

await main();

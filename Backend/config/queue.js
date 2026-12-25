import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import cloudinary from "./cloudinary.js";
import Product from "../models/product.js";
import SellerHistory from "../models/sellerHistory.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, "..", ".env") });

const isTest = process.env.NODE_ENV === "test";

let connection = null;
let queueAvailable = false;

let cacheQueue = null;
let orderQueue = null;
let mediaQueue = null;
const workers = [];

const DEFAULT_JOB_OPTS = {
  attempts: 3,
  backoff: { type: "exponential", delay: 1000 },
  removeOnComplete: 100,
  removeOnFail: 200,
};

/**
 * Extract Cloudinary public_id from a secure_url like
 * https://res.cloudinary.com/<cloud>/image/upload/v123/uploads/abc.jpg
 */
export function extractCloudinaryPublicId(url) {
  if (!url || typeof url !== "string" || !url.includes("res.cloudinary.com")) {
    return null;
  }
  const match = url.match(/\/upload\/(?:v\d+\/)?(.+?)\.[a-zA-Z0-9]+(?:\?.*)?$/);
  return match ? match[1] : null;
}

async function processOrderSideEffects({ orderId, products }) {
  if (!orderId || !Array.isArray(products) || products.length === 0) return;

  const productIds = products.map((p) => p.productId).filter(Boolean);
  const dbProducts = await Product.find({ _id: { $in: productIds } })
    .select("_id sellerId")
    .lean();
  const sellerMap = new Map(dbProducts.map((p) => [String(p._id), p.sellerId]));

  for (const item of products) {
    const sellerId = sellerMap.get(String(item.productId));
    if (!sellerId) continue;

    await SellerHistory.create({
      sellerId,
      productId: item.productId,
      quantity: item.quantity || 1,
      price: item.sellerPrice || item.price || 0,
      action: "sold",
      timestamp: new Date(),
    });
  }
}

async function processMediaCleanup({ imageUrl }) {
  const publicId = extractCloudinaryPublicId(imageUrl);
  if (!publicId) return;
  await cloudinary.uploader.destroy(publicId);
}

/**
 * Initialize BullMQ queues and background workers when REDIS_URL is configured.
 * Falls back gracefully to inline execution when REDIS_URL is absent.
 */
export function initQueues() {
  const redisUrl = process.env.REDIS_URL || "";
  if (!redisUrl || isTest || queueAvailable) return false;

  try {
    connection = new IORedis(redisUrl, {
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
    });

    cacheQueue = new Queue("cache-invalidation", { connection, defaultJobOptions: DEFAULT_JOB_OPTS });
    orderQueue = new Queue("order-side-effects", { connection, defaultJobOptions: DEFAULT_JOB_OPTS });
    mediaQueue = new Queue("media-cleanup", { connection, defaultJobOptions: DEFAULT_JOB_OPTS });

    const cacheWorker = new Worker(
      "cache-invalidation",
      async (job) => {
        const { invalidateByPrefixes } = await import("../middleware/redisCache.js");
        await invalidateByPrefixes(job.data.prefixes);
      },
      { connection, concurrency: 5 }
    );

    const orderWorker = new Worker(
      "order-side-effects",
      async (job) => {
        await processOrderSideEffects(job.data);
      },
      { connection, concurrency: 3 }
    );

    const mediaWorker = new Worker(
      "media-cleanup",
      async (job) => {
        await processMediaCleanup(job.data);
      },
      { connection, concurrency: 3 }
    );

    [cacheWorker, orderWorker, mediaWorker].forEach((w) => {
      w.on("failed", (job, err) => {
        console.error(`BullMQ job failed [${w.name}:${job?.id}]:`, err.message);
      });
      workers.push(w);
    });

    queueAvailable = true;
    console.log("✅ BullMQ queues & workers initialised");
    return true;
  } catch (err) {
    console.warn("⚠️  Failed to initialise BullMQ:", err.message);
    return false;
  }
}

export async function enqueueCacheInvalidation(prefixes) {
  if (!prefixes?.length) return;
  if (queueAvailable && cacheQueue) {
    await cacheQueue.add("invalidate", { prefixes });
    return;
  }
  const { invalidateByPrefixes } = await import("../middleware/redisCache.js");
  await invalidateByPrefixes(prefixes);
}

export async function enqueueOrderSideEffects(payload) {
  if (!payload?.orderId) return;
  if (queueAvailable && orderQueue) {
    await orderQueue.add("record-seller-sales", payload, {
      jobId: `order-sales-${payload.orderId}`,
    });
    return;
  }
  await processOrderSideEffects(payload).catch((err) =>
    console.error("Inline order side-effect error:", err.message)
  );
}

export async function enqueueMediaCleanup(imageUrl) {
  if (!imageUrl) return;
  if (queueAvailable && mediaQueue) {
    await mediaQueue.add("destroy-cloudinary", { imageUrl });
    return;
  }
  await processMediaCleanup({ imageUrl }).catch((err) =>
    console.error("Inline media cleanup error:", err.message)
  );
}

export async function closeQueues() {
  await Promise.all(workers.map((w) => w.close().catch(() => {})));
  await Promise.all(
    [cacheQueue, orderQueue, mediaQueue]
      .filter(Boolean)
      .map((q) => q.close().catch(() => {}))
  );
  if (connection) {
    await connection.quit().catch(() => {});
  }
}

export { queueAvailable };

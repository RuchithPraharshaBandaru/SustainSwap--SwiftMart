import mongoose from "mongoose";
import Order from "../models/orders.js";
import User from "../models/user.js";
import UserHistory from "../models/userHistory.js";
import CoinLedger from "../models/coinLedger.js";
import { enqueueOrderSideEffects } from "../config/queue.js";

/**
 * Atomically fulfil a paid Stripe order inside a MongoDB transaction.
 * Transitions paymentStatus from "Pending" -> "Completed", clears the user's
 * cart, and records the order in UserHistory. Stops immediately if no pending
 * order matched (idempotent across concurrent webhook + /stripe/confirm calls).
 */
export async function fulfil(orderId, sessionId) {
  const result = await mongoose.connection.transaction(async (session) => {
    const order = await Order.findOneAndUpdate(
      { _id: orderId, paymentStatus: "Pending" },
      {
        $set: {
          paymentStatus: "Completed",
          orderStatus: "Processing",
          paymentMethod: "Stripe",
          paymentProvider: "Stripe",
          stripeSessionId: sessionId,
        },
      },
      { session, new: true }
    );

    if (!order) {
      const existing = await Order.findById(orderId).session(session);
      if (!existing) return { notFound: true };
      return { alreadyCompleted: true, order: existing };
    }

    await User.updateOne(
      { _id: order.userId },
      { $set: { cart: [] } },
      { session }
    );

    await UserHistory.updateOne(
      { userId: order.userId },
      {
        $push: {
          orders: {
            orderId: order._id,
            products: order.products,
            totalAmount: order.totalAmount,
            purchaseDate: new Date(),
            status: "Completed",
          },
        },
      },
      { upsert: true, session }
    );

    return { alreadyCompleted: false, order };
  });

  if (result && !result.notFound && !result.alreadyCompleted && result.order) {
    await enqueueOrderSideEffects({
      orderId: String(result.order._id),
      products: result.order.products,
    }).catch(() => {});
  }
  return result;
}

/**
 * Atomically release reserved coins when a Stripe checkout session expires
 * or fails to initialize. Only affects orders still in "Pending" state.
 */
export async function releaseReservedCoins(orderId) {
  if (!orderId) return { notFound: true };

  return mongoose.connection.transaction(async (session) => {
    const order = await Order.findOneAndUpdate(
      { _id: orderId, paymentStatus: "Pending" },
      {
        $set: {
          paymentStatus: "Failed",
          orderStatus: "Cancelled",
        },
      },
      { session, new: true }
    );

    if (!order) {
      const existing = await Order.findById(orderId).session(session);
      if (!existing) return { notFound: true };
      return { alreadyHandled: true, order: existing };
    }

    if (order.coinsUsed > 0) {
      await CoinLedger.create(
        [
          {
            userId: order.userId,
            amount: order.coinsUsed,
            type: "release",
            refId: String(order._id),
          },
        ],
        { session }
      );
      await User.updateOne(
        { _id: order.userId },
        { $inc: { coins: order.coinsUsed } },
        { session }
      );
    }

    return { released: order.coinsUsed > 0, order };
  });
}

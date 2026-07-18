import Subscription from "../models/Subscription.js";
import User from "../models/User.js";

export const activateSubscription = async (userId, plan, durationDays) => {
  const expiresAt = new Date(Date.now() + durationDays * 86400000);

  await Subscription.create({ userId, plan, expiresAt });

  await User.findByIdAndUpdate(userId, { plan });

  return expiresAt;
};

export const checkSubscription = async (userId) => {
  const sub = await Subscription.findOne({ userId, status: "ACTIVE" });

  if (!sub) return "FREE";

  if (sub.expiresAt < new Date()) {
    sub.status = "EXPIRED";
    await sub.save();
    await User.findByIdAndUpdate(userId, { plan: "FREE" });
    return "FREE";
  }

  return sub.plan;
};

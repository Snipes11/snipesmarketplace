import { activateSubscription } from "../services/subscription.js";

export const subscribe = async (req, res) => {
  try {
    const { userId, plan } = req.body;

    const duration = plan === "PREMIUM_MONTHLY" ? 30 : 365;

    const expiry = await activateSubscription(
      userId,
      plan,
      duration
    );

    res.json({ msg: "Subscribed!", expiresAt: expiry });

  } catch (err) {
    res.json({ error: err.message });
  }
};

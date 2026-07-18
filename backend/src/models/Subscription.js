import mongoose from "mongoose";

const subscriptionSchema = new mongoose.Schema({
  userId: String,
  plan: String,
  expiresAt: Date,
  status: { type: String, default: "ACTIVE" },
});

export default mongoose.model("Subscription", subscriptionSchema);

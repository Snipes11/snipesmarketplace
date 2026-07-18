import axios from "axios";

export default function Subscriptions() {
  const subscribe = async (plan) => {
    const res = await axios.post("/api/subscribe", {
      userId: localStorage.getItem("uid"),
      plan,
    });
    alert("Subscribed: " + plan);
  };

  return (
    <div>
      <h1>Trading Bot Subscription</h1>

      <button onClick={() => subscribe("PREMIUM_MONTHLY")}>
        Subscribe Monthly – $20
      </button>

      <button onClick={() => subscribe("PREMIUM_YEARLY")}>
        Subscribe Yearly – $150
      </button>
    </div>
  );
}

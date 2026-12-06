import React, { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  MessageSquare,
  X,
  Send,
  Plus,
  ShoppingBag,
  ArrowRight,
  Star,
} from "lucide-react";
import { addBundleToCart, addItemToCart } from "../../redux/actions/cartActions";
import { getFallbackFoodImage } from "../../utils/imageFallback";

const STARTER_PROMPTS = [
  "High protein food under ₹300",
  "Plan dinner for 3 under ₹650",
  "Compare top rated kitchens",
  "What promo coupons work?",
];

const CopilotWidget = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { isAuthenticated } = useSelector((state) => state.user);
  const { cartItems = [] } = useSelector((state) => state.cart);
  const { referencePoint } = useSelector((state) => state.restaurants);

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: "welcome",
      role: "assistant",
      text: "Ask me for high-protein dishes, group budget combos, kitchen comparisons, or active promo codes.",
    },
  ]);

  const scrollRef = useRef(null);
  const nextIdRef = useRef(1);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  const sendMessage = async (textOverride) => {
    const query = (textOverride ?? input).trim();
    if (!query || streaming) return;

    setInput("");
    const seq = nextIdRef.current;
    nextIdRef.current += 2;
    const userMsgId = `u-${seq}`;
    const botMsgId = `b-${seq + 1}`;

    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: "user", text: query },
      { id: botMsgId, role: "assistant", text: "", toolData: null },
    ]);
    setStreaming(true);

    try {
      const subtotal = cartItems.reduce(
        (s, i) => s + (Number(i.foodItem?.price) || 0) * (Number(i.quantity) || 0),
        0
      );
      const base = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
      const token = localStorage.getItem("token");

      const response = await fetch(`${base}/api/v1/ai/copilot/stream`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          message: query,
          history: messages.slice(-4).map((m) => ({ role: m.role, text: m.text })),
          cartSummary: { subtotal, count: cartItems.length },
          location: referencePoint,
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error("Copilot stream failed");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split("\n\n");
        buffer = frames.pop() || "";

        for (const frame of frames) {
          const eventMatch = frame.match(/^event:\s*(.+)$/m);
          const dataMatch = frame.match(/^data:\s*(.+)$/m);
          if (!dataMatch) continue;
          const evName = eventMatch ? eventMatch[1].trim() : "message";
          const payload = JSON.parse(dataMatch[1]);

          if (evName === "tool_result") {
            setMessages((prev) =>
              prev.map((m) => (m.id === botMsgId ? { ...m, toolData: payload } : m))
            );
          } else if (evName === "token") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === botMsgId ? { ...m, text: m.text + payload.delta } : m
              )
            );
          }
        }
      }
    } catch {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === botMsgId
            ? { ...m, text: "Assistant unavailable right now. Please try again in a moment." }
            : m
        )
      );
    } finally {
      setStreaming(false);
    }
  };

  const quickAddDish = (foodId, restaurantId) => {
    if (!isAuthenticated) {
      toast.info("Sign in to add items to your cart");
      navigate("/users/login");
      return;
    }
    dispatch(addItemToCart(foodId, restaurantId, 1));
  };

  const quickLoadCombo = (plan) => {
    if (!isAuthenticated) {
      toast.info("Sign in to load a Feast combo");
      navigate("/users/login");
      return;
    }
    dispatch(
      addBundleToCart(
        plan.restaurant._id,
        plan.items.map((i) => ({ foodItemId: i.foodItemId, quantity: i.quantity }))
      )
    );
  };

  return (
    <>
      <button
        type="button"
        className="oi-copilot-launcher oi-no-print"
        onClick={() => setOpen((p) => !p)}
      >
        {open ? <X size={17} /> : <MessageSquare size={17} />}
        <span>{open ? "Close Assistant" : "Dining Copilot"}</span>
      </button>

      {open && (
        <section className="oi-copilot-window oi-no-print" aria-label="OrderIt Dining Copilot">
          <div className="oi-copilot-head">
            <div>
              <strong style={{ fontSize: "0.95rem" }}>OrderIt Dining Copilot</strong>
              <div style={{ fontSize: "0.72rem", opacity: 0.78 }}>
                Live menu search, macros, combos &amp; coupons
              </div>
            </div>
            <button
              type="button"
              style={{ border: "none", background: "transparent", color: "#fff", cursor: "pointer" }}
              onClick={() => setOpen(false)}
              aria-label="Close"
            >
              <X size={17} />
            </button>
          </div>

          <div className="oi-copilot-messages" ref={scrollRef}>
            {messages.length <= 1 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                {STARTER_PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    className="oi-preset-chip"
                    onClick={() => sendMessage(p)}
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}

            {messages.map((msg) => (
              <div
                key={msg.id}
                className={msg.role === "user" ? "oi-msg-user" : "oi-msg-bot"}
              >
                <div>{msg.text || (streaming && msg.role === "assistant" ? "Thinking..." : "")}</div>

                {/* Inline Tool Result: Dishes */}
                {msg.toolData?.actionType === "dishes" && msg.toolData.dishes?.length > 0 && (
                  <div style={{ display: "grid", gap: "8px", marginTop: "10px" }}>
                    {msg.toolData.dishes.slice(0, 3).map((rec) => (
                      <div
                        key={rec.dish._id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          padding: "7px",
                          borderRadius: "10px",
                          background: "var(--surface-subtle)",
                        }}
                      >
                        <img
                          src={rec.dish.images?.[0]?.url || getFallbackFoodImage(rec.dish.name)}
                          alt={rec.dish.name}
                          style={{ width: "38px", height: "38px", borderRadius: "8px", objectFit: "cover" }}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = getFallbackFoodImage(rec.dish.name);
                          }}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: "0.8rem" }}>{rec.dish.name}</div>
                          <div style={{ fontSize: "0.72rem", color: "var(--ink-muted)" }}>
                            ₹{rec.dish.price} · {rec.restaurant?.name}
                            {rec.dish.nutrition?.proteinG ? ` · ${rec.dish.nutrition.proteinG}g P` : ""}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="oi-btn oi-btn-primary oi-btn-sm"
                          style={{ padding: "4px 8px", fontSize: "0.74rem" }}
                          onClick={() => quickAddDish(rec.dish._id, rec.restaurant._id)}
                        >
                          <Plus size={12} /> Add
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Inline Tool Result: Feast Plans */}
                {msg.toolData?.actionType === "feast_plans" &&
                  msg.toolData.feastPlans?.slice(0, 2).map((plan) => (
                    <div
                      key={plan.restaurant._id}
                      style={{
                        marginTop: "10px",
                        padding: "9px",
                        borderRadius: "10px",
                        background: "var(--surface-subtle)",
                        border: "1px solid var(--border)",
                      }}
                    >
                      <div style={{ fontWeight: 800, fontSize: "0.82rem" }}>
                        {plan.restaurant.name} · ₹{plan.netTotal} net (₹{plan.perPersonCost}/guest)
                      </div>
                      <div style={{ fontSize: "0.74rem", color: "var(--ink-secondary)", margin: "4px 0 8px" }}>
                        {plan.items.map((i) => `${i.quantity}x ${i.name}`).join(" + ")}
                      </div>
                      <button
                        type="button"
                        className="oi-btn oi-btn-primary oi-btn-sm"
                        style={{ width: "100%" }}
                        onClick={() => quickLoadCombo(plan)}
                      >
                        <ShoppingBag size={12} /> Load Combo to Cart
                      </button>
                    </div>
                  ))}

                {/* Inline Tool Result: Restaurants */}
                {msg.toolData?.actionType === "restaurants" &&
                  msg.toolData.restaurants?.map((r) => (
                    <div
                      key={r._id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginTop: "8px",
                        padding: "7px 9px",
                        borderRadius: "10px",
                        background: "var(--surface-subtle)",
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: "0.82rem" }}>{r.name}</div>
                        <div style={{ fontSize: "0.72rem", color: "var(--ink-muted)" }}>
                          <Star size={11} style={{ verticalAlign: "-1px" }} /> {Number(r.ratings || 0).toFixed(1)}
                          {r.distanceKm != null ? ` · ${r.distanceKm} km · ${r.etaMinutes}m` : ""}
                        </div>
                      </div>
                      <Link
                        to={`/eats/stores/${r._id}/menus`}
                        className="oi-btn oi-btn-outline oi-btn-sm"
                        onClick={() => setOpen(false)}
                      >
                        Menu <ArrowRight size={11} />
                      </Link>
                    </div>
                  ))}

                {/* Inline Tool Result: Coupons */}
                {msg.toolData?.actionType === "coupons" && msg.toolData.coupons?.length > 0 && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "8px" }}>
                    {msg.toolData.coupons.map((c) => (
                      <Link
                        key={c.couponName}
                        to="/cart"
                        className="oi-badge oi-badge-veg"
                        onClick={() => setOpen(false)}
                      >
                        {c.couponName}: {c.discount}% OFF (₹{c.minAmount}+)
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <form
            className="oi-copilot-input-row"
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
          >
            <input
              type="text"
              className="oi-input"
              style={{ padding: "8px 10px", fontSize: "0.86rem" }}
              placeholder="Ask for cravings, combos, macros..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button
              type="submit"
              className="oi-btn oi-btn-primary oi-btn-sm"
              disabled={streaming}
              aria-label="Send message"
            >
              <Send size={14} />
            </button>
          </form>
        </section>
      )}
    </>
  );
};

export default CopilotWidget;

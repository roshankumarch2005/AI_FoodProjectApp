const axios = require("axios");
const { extractIntentFallback, scoreCatalogDishes } = require("./ai.service");
const { buildFeastPlans } = require("./feastPlanner.service");
const { extractLatLng, haversineDistanceKm, estimateDeliveryMinutes, DEFAULT_HUB } = require("../utils/geo");

const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = process.env.GROQ_MODEL || "qwen/qwen3.8-27b";

/**
 * Classifies natural conversation turn and executes live database tools.
 * Returns { replyText, actionType, cards, feastPlans, comparisons, coupons }.
 */
async function executeCopilotTurn({
  message = "",
  history = [],
  catalogEntries = [],
  menuCatalogs = [],
  restaurants = [],
  coupons = [],
  cartSummary = null,
  location = null,
}) {
  const raw = String(message || "").trim();
  const lower = raw.toLowerCase();

  // 1. Detect Group Feast / Meal Planning queries
  const feastMatch = lower.match(/\b(?:plan|combo|feast|dinner|lunch|meal)\b.*\bfor\s+(\d+)\b/i);
  const peopleMatch = lower.match(/\b(\d+)\s*(?:people|friends|guests|persons)\b/i);
  const wantsFeast =
    /\b(feast|combo|multi[\s-]*course|meal\s*plan|group\s*order)\b/i.test(lower) ||
    Boolean(feastMatch || peopleMatch);

  if (wantsFeast) {
    const guests = Math.min(8, Math.max(1, Number(feastMatch?.[1] || peopleMatch?.[1] || 2)));
    const budgetMatch = lower.match(/(?:under|budget|within|max|below|rs\.?|₹)\s*(\d{2,5})/i);
    const budgetInr = budgetMatch ? Number(budgetMatch[1]) : Math.max(450, guests * 250);
    const diet = /\b(pure\s*veg|vegetarian|veg\b)/i.test(lower) && !/\bnon[\s-]*veg\b/i.test(lower)
      ? "veg"
      : "any";
    const excludedAllergens = [];
    if (/nut|peanut/.test(lower)) excludedAllergens.push("nuts");
    if (/dairy|milk/.test(lower)) excludedAllergens.push("dairy");
    if (/gluten|wheat/.test(lower)) excludedAllergens.push("gluten");

    const feastPlans = buildFeastPlans({
      menuCatalogs,
      coupons,
      peopleCount: guests,
      budgetInr,
      diet,
      excludedAllergens,
      spicePreference: /spicy|hot/.test(lower) ? "spicy" : "any",
    });

    const summary = feastPlans.length
      ? `I ran the multi-course optimizer for ${guests} ${guests === 1 ? "guest" : "guests"} under ₹${budgetInr} and found ${feastPlans.length} balanced restaurant ${feastPlans.length === 1 ? "combo" : "combos"}. Top pick: ${feastPlans[0].restaurant.name} at ₹${feastPlans[0].netTotal} net (${feastPlans[0].perPersonCost}/guest).`
      : `I couldn't assemble a multi-course single-kitchen combo under ₹${budgetInr} for ${guests} guests. Try increasing your budget by ₹150–₹200 or removing allergen restrictions.`;

    return {
      actionType: "feast_plans",
      replyText: await maybePolishWithGroq(raw, summary, history),
      feastPlans: feastPlans.slice(0, 3),
    };
  }

  // 2. Detect Coupon / Promo inquiries
  if (/\b(coupon|promo|discount|code|offer|save|cheap)\b/i.test(lower) && !/\b(biryani|chicken|sushi|paneer|veg|spicy|protein)\b/i.test(lower)) {
    const active = coupons.map((c) => ({
      couponName: c.couponName,
      subTitle: c.subTitle,
      discount: c.discount,
      minAmount: c.minAmount,
      maxDiscount: c.maxDiscount,
      details: c.details,
    }));

    const cartNote =
      cartSummary?.subtotal > 0
        ? ` Your current cart is ₹${cartSummary.subtotal.toFixed(0)}.`
        : "";
    const summary = active.length
      ? `You have ${active.length} active promo codes: ${active.map((c) => `${c.couponName} (${c.discount}% off ₹${c.minAmount}+ up to ₹${c.maxDiscount || "∞"})`).join(", ")}.${cartNote} Orders ₹499+ also ship free.`
      : "There are currently no active coupons in MongoDB, though orders ₹499+ automatically unlock Free Delivery.";

    return {
      actionType: "coupons",
      replyText: await maybePolishWithGroq(raw, summary, history),
      coupons: active,
    };
  }

  // 3. Detect Restaurant Comparison / Nearest Kitchen queries
  if (/\b(compare|vs|versus|nearest|closest|fastest|best rated|review)\b/i.test(lower)) {
    const hubLat = Number.isFinite(Number(location?.lat)) ? Number(location.lat) : DEFAULT_HUB.lat;
    const hubLng = Number.isFinite(Number(location?.lng)) ? Number(location.lng) : DEFAULT_HUB.lng;

    const scoredRests = restaurants
      .map((r) => {
        const geo = extractLatLng(r.location?.coordinates);
        const distanceKm = geo ? haversineDistanceKm(hubLat, hubLng, geo.lat, geo.lng) : null;
        const etaMinutes = distanceKm !== null ? estimateDeliveryMinutes(distanceKm) : 28;
        const mentionedBoost = lower.includes(String(r.name || "").toLowerCase().split(" ")[0]) ? 50 : 0;
        return {
          _id: r._id,
          name: r.name,
          ratings: r.ratings,
          numOfReviews: r.numOfReviews,
          isVeg: r.isVeg,
          reviewSentiment: r.reviewSentiment,
          reviewTopMentions: (r.reviewTopMentions || []).slice(0, 3),
          distanceKm,
          etaMinutes,
          sortScore: mentionedBoost + (Number(r.ratings) || 0) * 5 - (distanceKm ?? 20) * 0.2,
        };
      })
      .sort((a, b) =>
        /\b(nearest|closest|fastest)\b/i.test(lower)
          ? (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999)
          : b.sortScore - a.sortScore
      )
      .slice(0, 3);

    const summary = scoredRests.length
      ? `Here is how the top matching kitchens stack up: ${scoredRests.map((r) => `${r.name} (${Number(r.ratings || 0).toFixed(1)}★${r.distanceKm != null ? `, ${r.distanceKm} km · ${r.etaMinutes}m` : ""})`).join(" vs ")}.`
      : "No restaurants available to compare right now.";

    return {
      actionType: "restaurants",
      replyText: await maybePolishWithGroq(raw, summary, history),
      restaurants: scoredRests,
    };
  }

  // 4. High-Protein / Calorie / Dish Concierge Search (Default Tool)
  const intent = extractIntentFallback(raw);
  const wantHighProtein = /\b(high[\s-]*protein|protein|gym|workout|muscle|lean)\b/i.test(lower);
  const maxCalMatch = lower.match(/(?:under|below|less than|<)\s*(\d{2,4})\s*(?:kcal|cal|calories)/i);
  const maxCalories = maxCalMatch ? Number(maxCalMatch[1]) : /\b(light|low[\s-]*cal|healthy)\b/i.test(lower) ? 400 : null;

  let recommendations = scoreCatalogDishes(catalogEntries, intent, raw);

  if (wantHighProtein || maxCalories != null) {
    // Re-filter/rank across full catalog using real Nutrition macros
    const healthEntries = catalogEntries
      .filter((e) => e.dish && e.dish.stock > 0)
      .filter((e) => {
        if (intent.diet === "veg" && !e.restaurant?.isVeg && !/veg|paneer|chaat|dal/.test(`${e.dish.name}`.toLowerCase())) {
          return false;
        }
        if (intent.maxPrice != null && e.dish.price > intent.maxPrice) return false;
        const cals = e.dish.nutrition?.calories || 380;
        const prot = e.dish.nutrition?.proteinG || 14;
        if (maxCalories != null && cals > maxCalories) return false;
        if (wantHighProtein && prot < 20) return false;
        return true;
      })
      .sort((a, b) => (b.dish.nutrition?.proteinG || 0) - (a.dish.nutrition?.proteinG || 0))
      .slice(0, 6)
      .map((e) => ({
        dish: {
          _id: e.dish._id,
          name: e.dish.name,
          price: e.dish.price,
          stock: e.dish.stock,
          images: e.dish.images,
          nutrition: e.dish.nutrition,
          aiAllergens: e.dish.aiAllergens || [],
        },
        category: e.category,
        restaurant: e.restaurant,
        matchReasons: [
          `${e.dish.nutrition?.proteinG || 20}g Protein`,
          `${e.dish.nutrition?.calories || 380} kcal`,
        ],
      }));

    if (healthEntries.length > 0) {
      recommendations = healthEntries;
    }
  } else {
    recommendations = recommendations.slice(0, 6).map((r) => {
      const fullEntry = catalogEntries.find((e) => String(e.dish?._id) === String(r.dish._id));
      return {
        ...r,
        dish: {
          ...r.dish,
          nutrition: fullEntry?.dish?.nutrition || null,
        },
      };
    });
  }

  const summary =
    recommendations.length > 0
      ? `Found ${recommendations.length} live dishes matching "${raw}". Top pick: ${recommendations[0].dish.name} from ${recommendations[0].restaurant.name} at ₹${recommendations[0].dish.price}.`
      : `No in-stock dishes matched "${raw}". Try broadening your budget or switching keywords (like biryani, paneer, tandoori, sushi, or chaat).`;

  return {
    actionType: "dishes",
    replyText: await maybePolishWithGroq(raw, summary, history),
    dishes: recommendations,
  };
}

async function maybePolishWithGroq(userMessage, groundedSummary, history = []) {
  if (!process.env.GROQ_API_KEY) {
    return groundedSummary;
  }
  try {
    const resp = await axios.post(
      GROQ_CHAT_URL,
      {
        model: GROQ_MODEL,
        messages: [
          {
            role: "system",
            content:
              "You are OrderIt Dining Copilot. Rewrite/respond naturally in 1-2 short helpful sentences strictly grounded ONLY in the factual database summary provided. Do not invent dishes, prices, or promo codes.",
          },
          ...history.slice(-4).map((m) => ({
            role: m.role === "assistant" ? "assistant" : "user",
            content: String(m.text || "").slice(0, 220),
          })),
          {
            role: "user",
            content: `User asked: "${userMessage}"\nGrounded DB facts: ${groundedSummary}`,
          },
        ],
        temperature: 0.35,
        max_tokens: 120,
      },
      {
        timeout: 8000,
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
          "Content-Type": "application/json",
        },
      }
    );
    return resp.data?.choices?.[0]?.message?.content?.trim() || groundedSummary;
  } catch {
    return groundedSummary;
  }
}

module.exports = { executeCopilotTurn };

const axios = require("axios");

const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = process.env.GROQ_MODEL || "qwen/qwen3.8-27b";

/**
 * Extract valid JSON from raw model output, stripping optional markdown code fences.
 */
function parseJsonSafely(rawContent) {
  if (!rawContent || typeof rawContent !== "string") {
    return null;
  }

  const trimmed = rawContent.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fencedMatch && fencedMatch[1]) {
      try {
        return JSON.parse(fencedMatch[1].trim());
      } catch {
        return null;
      }
    }
    const objectMatch = trimmed.match(/\{[\s\S]*\}/);
    if (objectMatch) {
      try {
        return JSON.parse(objectMatch[0]);
      } catch {
        return null;
      }
    }
    return null;
  }
}

function buildFallbackDishMetadata({ name, category, spiceLevel, price }) {
  const safeName = (name || "House Special").trim();
  const safeCat = (category || "Signature").trim();
  const safeSpice = (spiceLevel || "Medium").trim();
  const hay = `${safeName} ${safeCat}`.toLowerCase();

  const tags = [];
  if (isLikelyVegetarian({ name: safeName, description: "" }, safeCat, { isVeg: false })) {
    tags.push("Vegetarian");
  } else {
    tags.push("Protein Rich");
  }
  if (/biryani|dum|tandoor|tikka|masala|curry|chettinad/.test(hay)) {
    tags.push("Chef Signature");
  } else if (/chaat|puri|roll|fries|popcorn|wing|burger/.test(hay)) {
    tags.push("Quick Bite");
  } else if (/sushi|roll|maki|nigiri|tempura/.test(hay)) {
    tags.push("Japanese Craft");
  } else {
    tags.push(safeCat);
  }
  if (Number(price) > 0 && Number(price) <= 180) {
    tags.push("Budget Friendly");
  }
  if (/spice|spicy|chili|65|pepper|masala|chettinad|andhra/.test(hay)) {
    tags.push("Spicy");
  } else if (tags.length < 3) {
    tags.push(`${safeSpice} Spice`);
  }

  const allergens = [];
  if (/paneer|butter|cheese|ghee|cream|malai|kheer|lassi|rabri|gulab|milk|makhani|korma/.test(hay)) {
    allergens.push("Dairy");
  }
  if (/naan|roti|paratha|kulcha|puri|bhatura|burger|noodle|samosa|tempura|bread|roll|bun/.test(hay)) {
    allergens.push("Gluten");
  }
  if (/kaju|cashew|badam|almond|peanut|walnut|pistachio|pista|barfi/.test(hay)) {
    allergens.push("Nuts");
  }
  if (/soy|sushi|teriyaki|maki|tempura|manchurian/.test(hay)) {
    allergens.push("Soy");
  }

  let bestFor = ["Lunch", "Dinner"];
  if (/gulab|jamun|halwa|barfi|cake|ice|sweet|dessert|brownie/.test(hay)) {
    bestFor = ["Dessert"];
  } else if (/chaat|puri|samosa|pakora|fries|cutlet|bhel|sev/.test(hay)) {
    bestFor = ["Snacks", "Anytime"];
  }

  const serves = /biryani|bucket|combo|platter|family|full|pot/i.test(hay) ? "1-2" : "1";

  return {
    description: `Freshly prepared ${safeName} crafted in our ${safeCat.toLowerCase()} kitchen${Number(price) > 0 ? ` — balanced ${safeSpice.toLowerCase()} flavor` : ""}.`,
    tags: Array.from(new Set(tags)).slice(0, 4),
    allergens: Array.from(new Set(allergens)),
    serves,
    bestFor,
  };
}

exports.parseJsonSafely = parseJsonSafely;

exports.generateDishDescription = async ({
  name,
  category,
  spiceLevel,
  price,
}) => {
  const prompt = `
You are a professional culinary menu curator.

Generate ONLY valid JSON matching this schema:
{
  "description": "Concise appetizing 1-sentence menu description (max 24 words)",
  "tags": ["2 to 4 short restaurant tags like 'High Protein', 'Pure Veg', 'Street Style', 'Chef Special'"],
  "allergens": ["Realistic allergens like 'Dairy', 'Gluten', 'Nuts', 'Soy', 'Shellfish' or [] if none"],
  "serves": "1" or "1-2" or "2",
  "bestFor": ["1 to 3 meal timings from: Breakfast, Lunch, Snacks, Dinner, Dessert"]
}

Rules:
- Do NOT classify savory mains/biryani/chaat as Dessert.
- Keep allergens accurate to ingredients implied by the dish name.
- Dish Name: ${String(name).slice(0, 120)}
- Category: ${String(category).slice(0, 80)}
- Spice Level: ${String(spiceLevel).slice(0, 40)}
- Base Price (INR): ${Number(price) || 0}
`;

  if (!process.env.GROQ_API_KEY) {
    return buildFallbackDishMetadata({ name, category, spiceLevel, price });
  }

  try {
    const response = await axios.post(
      GROQ_CHAT_URL,
      {
        model: GROQ_MODEL,
        messages: [{ role: "user", content: prompt }],
        temperature: 0.35,
        max_tokens: 300,
        response_format: { type: "json_object" },
      },
      {
        timeout: 15000,
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
          "Content-Type": "application/json",
        },
      }
    );

    const parsed = parseJsonSafely(response.data?.choices?.[0]?.message?.content);
    if (!parsed || typeof parsed.description !== "string") {
      return buildFallbackDishMetadata({ name, category, spiceLevel, price });
    }

    return {
      description: parsed.description.trim(),
      tags: Array.isArray(parsed.tags) ? parsed.tags.slice(0, 5).map(String) : [],
      allergens: Array.isArray(parsed.allergens)
        ? parsed.allergens.slice(0, 5).map(String)
        : [],
      serves: parsed.serves ? String(parsed.serves) : "1",
      bestFor: Array.isArray(parsed.bestFor)
        ? parsed.bestFor.slice(0, 3).map(String)
        : ["Lunch", "Dinner"],
    };
  } catch (error) {
    console.error("Groq generateDishDescription fallback:", error.message);
    return buildFallbackDishMetadata({ name, category, spiceLevel, price });
  }
};

const STOPWORDS = new Set([
  "i",
  "want",
  "craving",
  "for",
  "me",
  "some",
  "something",
  "food",
  "dish",
  "dishes",
  "eat",
  "under",
  "below",
  "less",
  "than",
  "within",
  "inr",
  "rs",
  "rupees",
  "with",
  "without",
  "no",
  "free",
  "and",
  "or",
  "the",
  "a",
  "an",
  "good",
  "best",
  "please",
  "find",
  "show",
]);

const NON_VEG_TERMS = [
  "chicken",
  "mutton",
  "lamb",
  "beef",
  "pork",
  "fish",
  "prawn",
  "shrimp",
  "crab",
  "salmon",
  "tuna",
  "egg",
  "keema",
  "kebab",
  "shawarma",
  "sushi",
  "popcorn chicken",
  "zinger",
  "wings",
  "drumstick",
  "non-veg",
  "non veg",
];

function extractIntentFallback(rawQuery = "", overrides = {}) {
  const lower = String(rawQuery || "").toLowerCase();

  let maxPrice = overrides.maxPrice != null ? Number(overrides.maxPrice) : null;
  if (maxPrice == null || Number.isNaN(maxPrice)) {
    const priceMatch = lower.match(/(?:under|below|max|within|<=?|rs\.?|₹)\s*(\d{2,5})/i);
    if (priceMatch) {
      maxPrice = Number(priceMatch[1]);
    }
  }

  let diet = "any";
  if (overrides.vegOnly || /\b(pure\s*veg|vegetarian|veg\b)/i.test(lower)) {
    if (!/\bnon[\s-]*veg\b/i.test(lower)) {
      diet = "veg";
    }
  } else if (/\bnon[\s-]*veg\b/i.test(lower)) {
    diet = "non-veg";
  }

  const excludedAllergens = [];
  if (/\b(nut[\s-]*free|no nuts|no peanuts|peanut[\s-]*free)\b/i.test(lower)) {
    excludedAllergens.push("nuts", "peanuts");
  }
  if (/\b(dairy[\s-]*free|no dairy|lactose[\s-]*free)\b/i.test(lower)) {
    excludedAllergens.push("dairy", "milk");
  }
  if (/\b(gluten[\s-]*free|no gluten)\b/i.test(lower)) {
    excludedAllergens.push("gluten", "wheat");
  }

  let spice = "any";
  if (/\b(spicy|hot|fiery|chili|chilli|masala|pepper)\b/i.test(lower)) {
    spice = "spicy";
  } else if (/\b(mild|light|gentle|bland)\b/i.test(lower)) {
    spice = "mild";
  }

  let bestFor = null;
  if (/\b(snack|chaat|evening)\b/i.test(lower)) bestFor = "Snacks";
  else if (/\b(sweet|dessert|gulab|jamun|ice\s*cream|cake|brownie)\b/i.test(lower))
    bestFor = "Dessert";
  else if (/\b(breakfast|morning)\b/i.test(lower)) bestFor = "Breakfast";
  else if (/\b(dinner|night|feast)\b/i.test(lower)) bestFor = "Dinner";
  else if (/\b(lunch|meal|thali)\b/i.test(lower)) bestFor = "Lunch";

  const tokens = lower
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w) && !/^\d+$/.test(w));

  return {
    keywords: Array.from(new Set(tokens)).slice(0, 8),
    diet,
    excludedAllergens,
    spice,
    maxPrice,
    bestFor,
    summary:
      tokens.length > 0
        ? `Matched dishes for ${tokens.join(", ")}${maxPrice ? ` under ₹${maxPrice}` : ""}.`
        : "Top-rated picks across OrderIt restaurants.",
  };
}

function isLikelyVegetarian(dish, category, restaurant) {
  if (restaurant?.isVeg) return true;
  const hay = `${dish.name || ""} ${category || ""} ${dish.description || ""} ${(dish.aiTags || []).join(" ")}`.toLowerCase();
  if (/\b(pure\s*veg|vegetarian)\b/.test(hay) && !/\bnon[\s-]*veg\b/.test(hay)) {
    return true;
  }
  return !NON_VEG_TERMS.some((term) => hay.includes(term));
}

function scoreCatalogDishes(catalogEntries, intent, rawQuery = "") {
  const lowerQuery = String(rawQuery || "").trim().toLowerCase();
  const keywords = (intent.keywords || []).map((k) => String(k).toLowerCase());
  const excludedAllergens = (intent.excludedAllergens || []).map((a) =>
    String(a).toLowerCase()
  );

  const scored = [];

  for (const entry of catalogEntries) {
    const { dish, category, restaurant } = entry;
    if (!dish || !dish._id || dish.stock <= 0) continue;

    const price = Number(dish.price) || 0;
    if (intent.maxPrice != null && price > intent.maxPrice) {
      continue;
    }

    const vegGuess = isLikelyVegetarian(dish, category, restaurant);
    if (intent.diet === "veg" && !vegGuess) {
      continue;
    }

    const dishAllergens = (dish.aiAllergens || []).map((a) => String(a).toLowerCase());
    if (
      excludedAllergens.length > 0 &&
      dishAllergens.some((a) => excludedAllergens.some((ex) => a.includes(ex)))
    ) {
      continue;
    }

    const nameLow = (dish.name || "").toLowerCase();
    const descLow = `${dish.description || ""} ${dish.aiDescription || ""}`.toLowerCase();
    const catLow = (category || "").toLowerCase();
    const restLow = (restaurant?.name || "").toLowerCase();
    const tagsLow = (dish.aiTags || []).map((t) => String(t).toLowerCase());
    const bestForLow = (dish.aiBestFor || []).map((b) => String(b).toLowerCase());

    let score = (Number(restaurant?.ratings) || 3) * 2;
    const matchReasons = [];

    if (lowerQuery && nameLow.includes(lowerQuery)) {
      score += 25;
      matchReasons.push(`Direct name match`);
    }

    let keywordHits = 0;
    for (const kw of keywords) {
      if (!kw || kw === "veg" || kw === "vegetarian") continue;
      if (nameLow.includes(kw)) {
        score += 14;
        keywordHits += 1;
      } else if (catLow.includes(kw) || tagsLow.some((t) => t.includes(kw))) {
        score += 10;
        keywordHits += 1;
      } else if (descLow.includes(kw) || restLow.includes(kw)) {
        score += 6;
        keywordHits += 1;
      }
    }

    if (keywordHits > 0) {
      matchReasons.push(
        `Matches ${keywords.filter((k) => !["veg", "vegetarian", "spicy", "mild"].includes(k)).slice(0, 2).join(" & ") || "your craving"}`
      );
    }

    if (intent.bestFor) {
      const target = intent.bestFor.toLowerCase();
      if (
        bestForLow.includes(target) ||
        catLow.includes(target) ||
        descLow.includes(target)
      ) {
        score += 8;
        matchReasons.push(`Great for ${intent.bestFor}`);
      }
    }

    if (intent.spice === "spicy" && /spice|spicy|chili|masala|pepper|hyderabad|chettinad|65|tandoori/i.test(`${nameLow} ${descLow} ${tagsLow.join(" ")}`)) {
      score += 9;
      matchReasons.push("Bold & spicy profile");
    }

    if (intent.diet === "veg" && vegGuess) {
      score += restaurant?.isVeg ? 7 : 4;
      matchReasons.push(restaurant?.isVeg ? "Pure Veg Kitchen" : "Vegetarian Choice");
    }

    if (intent.maxPrice != null) {
      score += 5;
      matchReasons.push(`Within ₹${intent.maxPrice} budget`);
    }

    if (restaurant?.reviewSentiment === "positive") {
      score += 4;
      matchReasons.push("Positive AI review sentiment");
    }

    if ((Number(restaurant?.ratings) || 0) >= 3.6) {
      matchReasons.push(`${Number(restaurant.ratings).toFixed(1)}★ rated restaurant`);
    }

    if (keywords.length > 0 && keywordHits === 0 && intent.diet === "any" && !intent.bestFor && intent.maxPrice == null) {
      continue;
    }

    scored.push({
      score,
      dish: {
        _id: dish._id,
        name: dish.name,
        price: dish.price,
        stock: dish.stock,
        description: dish.aiDescription || dish.description,
        images: dish.images,
        aiTags: dish.aiTags || [],
        aiAllergens: dish.aiAllergens || [],
        aiServes: dish.aiServes || "",
        aiBestFor: dish.aiBestFor || [],
        isVegLikely: vegGuess,
      },
      category,
      restaurant: {
        _id: restaurant?._id,
        name: restaurant?.name,
        address: restaurant?.address,
        ratings: restaurant?.ratings,
        isVeg: restaurant?.isVeg,
        reviewSentiment: restaurant?.reviewSentiment,
      },
      matchReasons: Array.from(new Set(matchReasons)).slice(0, 3),
    });
  }

  scored.sort((a, b) => b.score - a.score || a.dish.price - b.dish.price);
  return scored.slice(0, 9);
}

exports.extractIntentFallback = extractIntentFallback;
exports.scoreCatalogDishes = scoreCatalogDishes;
exports.isLikelyVegetarian = isLikelyVegetarian;

exports.recommendDishesWithAI = async ({
  query,
  maxPrice,
  vegOnly,
  catalogEntries,
}) => {
  let intent = extractIntentFallback(query, { maxPrice, vegOnly });

  if (process.env.GROQ_API_KEY && String(query || "").trim()) {
    try {
      const prompt = `
Extract structured Indian & international food-ordering intent from this customer request.
Return ONLY valid JSON:
{
  "keywords": ["1-6 lowercase dish, cuisine, or flavor keywords like 'biryani', 'paneer', 'sushi', 'chaat', 'dessert', 'crispy'"],
  "diet": "veg" | "non-veg" | "any",
  "excludedAllergens": ["any excluded allergens like 'nuts', 'dairy', 'gluten'"],
  "spice": "mild" | "spicy" | "any",
  "maxPrice": number or null,
  "bestFor": "Breakfast" | "Lunch" | "Snacks" | "Dinner" | "Dessert" | null,
  "summary": "Friendly 1-sentence note summarizing what we looked for (max 20 words)"
}

Customer request: "${String(query).slice(0, 220)}"
Explicit UI constraints: vegOnly=${Boolean(vegOnly)}, maxPrice=${maxPrice ?? "none"}
`;

      const response = await axios.post(
        GROQ_CHAT_URL,
        {
          model: GROQ_MODEL,
          messages: [{ role: "user", content: prompt }],
          temperature: 0.2,
          max_tokens: 220,
          response_format: { type: "json_object" },
        },
        {
          timeout: 12000,
          headers: {
            Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
            "Content-Type": "application/json",
          },
        }
      );

      const parsed = parseJsonSafely(
        response.data?.choices?.[0]?.message?.content
      );

      if (parsed && typeof parsed === "object") {
        intent = {
          keywords: Array.isArray(parsed.keywords)
            ? parsed.keywords.map((k) => String(k).toLowerCase()).slice(0, 8)
            : intent.keywords,
          diet:
            vegOnly
              ? "veg"
              : ["veg", "non-veg", "any"].includes(parsed.diet)
                ? parsed.diet
                : intent.diet,
          excludedAllergens: Array.isArray(parsed.excludedAllergens)
            ? parsed.excludedAllergens.map((a) => String(a).toLowerCase())
            : intent.excludedAllergens,
          spice: ["mild", "spicy", "any"].includes(parsed.spice)
            ? parsed.spice
            : intent.spice,
          maxPrice:
            maxPrice != null
              ? Number(maxPrice)
              : parsed.maxPrice != null && Number.isFinite(Number(parsed.maxPrice))
                ? Number(parsed.maxPrice)
                : intent.maxPrice,
          bestFor: parsed.bestFor || intent.bestFor,
          summary:
            typeof parsed.summary === "string" && parsed.summary.trim()
              ? parsed.summary.trim()
              : intent.summary,
        };
      }
    } catch (error) {
      console.error("Groq recommendDishesWithAI intent fallback:", error.message);
    }
  }

  const recommendations = scoreCatalogDishes(catalogEntries, intent, query);
  return {
    intent,
    summary: intent.summary,
    count: recommendations.length,
    recommendations,
  };
};

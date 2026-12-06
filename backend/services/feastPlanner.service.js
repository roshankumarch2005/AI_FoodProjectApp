const {
  calculateCouponDiscount,
  calculateDeliveryFee,
  roundCurrency,
} = require("../utils/pricing");
const { isLikelyVegetarian } = require("./ai.service");

function classifyCourse(category = "", dishName = "") {
  const text = `${category} ${dishName}`.toLowerCase();
  if (/dessert|sweet|cake|gulab|jamun|kheer|halwa|brownie|ice\s*cream|barfi/.test(text)) {
    return "dessert";
  }
  if (/bread|naan|roti|paratha|kulcha|coleslaw|mashed|raita|dip|side/.test(text)) {
    return "side";
  }
  if (/starter|chaat|puri|soup|wing|popcorn|tender|fry|kebab|tikka|samosa|pakora/.test(text)) {
    return "starter";
  }
  return "main";
}

function findBestCouponForSubtotal(coupons = [], subtotal = 0) {
  let best = { coupon: null, discountAmount: 0, finalSubtotal: roundCurrency(subtotal) };

  for (const c of coupons) {
    const res = calculateCouponDiscount(c, subtotal);
    if (res.valid && res.discountAmount > best.discountAmount) {
      best = {
        coupon: c,
        discountAmount: res.discountAmount,
        finalSubtotal: res.finalSubtotal,
      };
    }
  }
  return best;
}

/**
 * Constrained multi-course meal combo optimizer for a single restaurant.
 * Optimizes course balance, guest coverage, budget utilization, and promo savings.
 */
function buildFeastPlans({
  menuCatalogs = [],
  coupons = [],
  peopleCount = 2,
  budgetInr = 600,
  diet = "any",
  excludedAllergens = [],
  spicePreference = "any",
}) {
  const guests = Math.min(8, Math.max(1, Number(peopleCount) || 2));
  const budget = Math.max(100, Number(budgetInr) || 600);
  const excludedLow = (excludedAllergens || []).map((a) => String(a).toLowerCase());

  const plans = [];

  for (const catalog of menuCatalogs) {
    const { restaurant, categories = [] } = catalog;
    if (!restaurant?._id) continue;

    if (diet === "veg" && !restaurant.isVeg) {
      // Allow individual veg dishes only if kitchen has valid veg options
    }

    const buckets = { starter: [], main: [], side: [], dessert: [] };

    for (const cat of categories) {
      for (const dish of cat.items || []) {
        if (!dish?._id || dish.stock <= 0) continue;

        const price = Number(dish.price) || 0;
        if (price <= 0 || price > budget * 1.25) continue;

        const vegOk = isLikelyVegetarian(dish, cat.category, restaurant);
        if (diet === "veg" && !vegOk) continue;

        const allergens = (dish.aiAllergens || []).map((a) => String(a).toLowerCase());
        if (
          excludedLow.length > 0 &&
          allergens.some((a) => excludedLow.some((ex) => a.includes(ex)))
        ) {
          continue;
        }

        const course = classifyCourse(cat.category, dish.name);
        const hay = `${dish.name} ${dish.description || ""} ${(dish.aiTags || []).join(" ")}`.toLowerCase();
        const spiceBonus =
          spicePreference === "spicy" && /spice|spicy|chili|masala|pepper|65|tandoori/.test(hay)
            ? 8
            : 0;

        buckets[course].push({
          dish,
          category: cat.category,
          course,
          price,
          spiceBonus,
        });
      }
    }

    // Need at least 2 dishes total (and at least 1 main/starter) to build a feast
    const totalEligible =
      buckets.starter.length +
      buckets.main.length +
      buckets.side.length +
      buckets.dessert.length;
    if (totalEligible < 2) continue;

    for (const key of Object.keys(buckets)) {
      buckets[key].sort((a, b) => a.price - b.price);
    }

    const starters = [null, ...buckets.starter.slice(0, 6)];
    const mains = buckets.main.length ? buckets.main.slice(0, 8) : buckets.starter.slice(0, 5);
    const sides = [null, ...buckets.side.slice(0, 4)];
    const desserts = [null, ...buckets.dessert.slice(0, 4)];

    let bestForStore = null;

    for (const m of mains) {
      if (!m) continue;
      const mainQty = Math.min(m.dish.stock, guests >= 4 ? 2 : 1);

      for (const st of starters) {
        if (st && String(st.dish._id) === String(m.dish._id)) continue;

        for (const sd of sides) {
          if (
            sd &&
            (String(sd.dish._id) === String(m.dish._id) ||
              (st && String(sd.dish._id) === String(st.dish._id)))
          ) {
            continue;
          }

          for (const ds of desserts) {
            if (
              ds &&
              (String(ds.dish._id) === String(m.dish._id) ||
                (st && String(st.dish._id) === String(ds.dish._id)) ||
                (sd && String(sd.dish._id) === String(ds.dish._id)))
            ) {
              continue;
            }

            const chosen = [
              { ...m, quantity: mainQty },
              ...(st ? [{ ...st, quantity: 1 }] : []),
              ...(sd ? [{ ...sd, quantity: guests >= 3 ? Math.min(sd.dish.stock, 2) : 1 }] : []),
              ...(ds ? [{ ...ds, quantity: 1 }] : []),
            ];

            if (chosen.length < 2) continue;

            const itemsSubtotal = roundCurrency(
              chosen.reduce((s, item) => s + item.price * item.quantity, 0)
            );
            const couponMatch = findBestCouponForSubtotal(coupons, itemsSubtotal);
            const deliveryCharge = calculateDeliveryFee(itemsSubtotal);
            const netTotal = roundCurrency(couponMatch.finalSubtotal + deliveryCharge);

            if (netTotal > budget) continue;

            const uniqueCourses = new Set(chosen.map((c) => c.course)).size;
            const totalUnits = chosen.reduce((s, c) => s + c.quantity, 0);
            const utilizationRatio = netTotal / budget;
            const spiceScore = chosen.reduce((s, c) => s + c.spiceBonus, 0);
            const coverageScore = Math.min(guests, totalUnits) * 14;

            const score =
              uniqueCourses * 25 +
              coverageScore +
              utilizationRatio * 20 +
              (deliveryCharge === 0 ? 10 : 0) +
              (couponMatch.discountAmount > 0 ? 12 : 0) +
              (Number(restaurant.ratings) || 3) * 4 +
              spiceScore;

            if (!bestForStore || score > bestForStore.score) {
              bestForStore = {
                score,
                restaurant: {
                  _id: restaurant._id,
                  name: restaurant.name,
                  address: restaurant.address,
                  ratings: restaurant.ratings,
                  isVeg: restaurant.isVeg,
                  images: restaurant.images,
                },
                items: chosen.map((c) => ({
                  foodItemId: String(c.dish._id),
                  name: c.dish.name,
                  price: c.price,
                  quantity: c.quantity,
                  course: c.course,
                  category: c.category,
                  image: c.dish.images?.[0]?.url || "",
                })),
                coursesCount: uniqueCourses,
                totalUnits,
                itemsSubtotal,
                bestCoupon: couponMatch.coupon
                  ? {
                      couponName: couponMatch.coupon.couponName,
                      discount: couponMatch.coupon.discount,
                      discountAmount: couponMatch.discountAmount,
                    }
                  : null,
                discountAmount: couponMatch.discountAmount,
                deliveryCharge,
                netTotal,
                perPersonCost: roundCurrency(netTotal / guests),
                summary: `${chosen.length} dishes (${uniqueCourses} courses) for ${guests} ${
                  guests === 1 ? "guest" : "guests"
                } at ₹${netTotal}${
                  couponMatch.discountAmount > 0
                    ? ` using ${couponMatch.coupon.couponName} (-₹${couponMatch.discountAmount})`
                    : ""
                }${deliveryCharge === 0 ? " + Free Delivery" : ""}`,
              };
            }
          }
        }
      }
    }

    if (bestForStore) {
      plans.push(bestForStore);
    }
  }

  plans.sort((a, b) => b.score - a.score);
  return plans.slice(0, 4);
}

module.exports = {
  classifyCourse,
  findBestCouponForSubtotal,
  buildFeastPlans,
};

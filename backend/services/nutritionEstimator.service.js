/**
 * Estimates culinary macronutrients (calories, protein, carbs, fat, fiber) per dish.
 * Tuned for Indian restaurant & international casual dining menus.
 */
function estimateDishNutrition({ name = "", category = "", description = "", price = 150 }) {
  const text = `${name} ${category} ${description}`.toLowerCase();

  // Baseline template per culinary category
  let calories = 380;
  let proteinG = 14;
  let carbsG = 42;
  let fatG = 16;
  let fiberG = 4;

  if (/soup/.test(text)) {
    calories = 165;
    proteinG = /chicken|mutton|egg|prawn/.test(text) ? 16 : 6;
    carbsG = 14;
    fatG = 5;
    fiberG = 3;
  } else if (/coleslaw|salad|raita/.test(text)) {
    calories = 180;
    proteinG = 4;
    carbsG = 16;
    fatG = 11;
    fiberG = 4;
  } else if (/chaat|puri|samosa|pakora|bhel|kachori|vada/.test(text)) {
    calories = 290;
    proteinG = 7;
    carbsG = 38;
    fatG = 12;
    fiberG = 4;
  } else if (/naan|roti|paratha|kulcha|bread/.test(text)) {
    calories = /butter|cheese|garlic/.test(text) ? 295 : 220;
    proteinG = 7;
    carbsG = 44;
    fatG = /butter|cheese/.test(text) ? 10 : 4;
    fiberG = 3;
  } else if (/dessert|cake|gulab|jamun|halwa|barfi|brownie|sweet|kheer|rabri/.test(text)) {
    calories = 340;
    proteinG = 5;
    carbsG = 48;
    fatG = 15;
    fiberG = 2;
  } else if (/sushi|maki|nigiri/.test(text)) {
    calories = 320;
    proteinG = /salmon|tuna|shrimp|prawn|crab|chicken/.test(text) ? 24 : 11;
    carbsG = 42;
    fatG = 7;
    fiberG = 3;
  } else if (/biryani|biriyani|pulao/.test(text)) {
    const hasMeat = /chicken|mutton|lamb|egg|prawn|fish|keema/.test(text);
    calories = hasMeat ? 620 : 490;
    proteinG = hasMeat ? 31 : 13;
    carbsG = 66;
    fatG = hasMeat ? 24 : 17;
    fiberG = 4;
  } else if (/bucket|wings|popcorn|tenders|fried chicken|zinger|burger|sandwich/.test(text)) {
    const isLarge = /bucket|combo|platter|family/.test(text) || Number(price) >= 450;
    calories = isLarge ? 780 : 470;
    proteinG = isLarge ? 48 : 27;
    carbsG = isLarge ? 46 : 34;
    fatG = isLarge ? 42 : 24;
    fiberG = 2;
  } else if (/tandoor|grill|tikka|kebab|platter/.test(text)) {
    const hasMeat = /chicken|mutton|lamb|fish|prawn|seekh/.test(text);
    calories = /platter/.test(text) ? 640 : 410;
    proteinG = hasMeat ? (/platter/.test(text) ? 44 : 30) : 20;
    carbsG = 16;
    fatG = 20;
    fiberG = 3;
  } else if (/paneer/.test(text)) {
    calories = 430;
    proteinG = 21;
    carbsG = 22;
    fatG = 28;
    fiberG = 4;
  } else if (/mutton|chicken|fish|prawn|curry|masala|rogan|korma|gravy/.test(text)) {
    const hasMeat = /mutton|chicken|fish|prawn|lamb|keema/.test(text);
    calories = hasMeat ? 480 : 350;
    proteinG = hasMeat ? 30 : 12;
    carbsG = 18;
    fatG = 26;
    fiberG = 4;
  } else if (/mac\s*&?\s*cheese|mashed potatoes/.test(text)) {
    calories = 390;
    proteinG = 14;
    carbsG = 40;
    fatG = 19;
    fiberG = 3;
  }

  return {
    calories,
    proteinG,
    carbsG,
    fatG,
    fiberG,
  };
}

module.exports = { estimateDishNutrition };

const mongoose = require("mongoose");
const FoodItem = require("../models/foodItem");
const Menu = require("../models/menu");
const { estimateDishNutrition } = require("../services/nutritionEstimator.service");
const { loadEnv } = require("./env");

loadEnv();

async function run() {
  await mongoose.connect(process.env.DB_LOCAL_URI);

  const menus = await Menu.find().populate("menu.items").lean();
  const catMap = new Map();
  for (const menuDoc of menus) {
    for (const cat of menuDoc.menu || []) {
      for (const item of cat.items || []) {
        if (item?._id) {
          catMap.set(String(item._id), cat.category || "");
        }
      }
    }
  }

  const foods = await FoodItem.find();
  let updated = 0;

  for (const food of foods) {
    if (!food.nutrition || !food.nutrition.calories) {
      food.nutrition = estimateDishNutrition({
        name: food.name,
        category: catMap.get(String(food._id)) || "",
        description: food.aiDescription || food.description || "",
        price: food.price,
      });
      await food.save();
      updated += 1;
    }
  }

  console.log(`Nutrition macro enrichment complete. Updated ${updated} / ${foods.length} dishes.`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

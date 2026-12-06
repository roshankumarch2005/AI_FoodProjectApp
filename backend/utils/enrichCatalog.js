const mongoose = require("mongoose");
const FoodItem = require("../models/foodItem");
const Menu = require("../models/menu");
const { generateDishDescription } = require("../services/ai.service");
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
          catMap.set(String(item._id), cat.category || "Main Course");
        }
      }
    }
  }

  const missing = await FoodItem.find({
    $or: [{ aiDescription: { $exists: false } }, { aiDescription: "" }],
  });

  let updated = 0;
  for (const food of missing) {
    const category = catMap.get(String(food._id)) || "Chef Special";
    const meta = await generateDishDescription({
      name: food.name,
      category,
      spiceLevel: "Medium",
      price: food.price,
    });
    food.aiDescription = meta.description;
    food.aiTags = meta.tags;
    food.aiAllergens = meta.allergens;
    food.aiServes = meta.serves;
    food.aiBestFor = meta.bestFor;
    await food.save();
    updated += 1;
  }

  console.log(`Catalog AI enrichment complete. Enriched ${updated} items.`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

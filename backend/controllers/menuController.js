const Menu = require("../models/menu");
const ErrorHandler = require("../utils/errorHandler");
const catchAsync = require("../middlewares/catchAsyncErrors");
const { classifyCourse } = require("../services/feastPlanner.service");

// GET ALL MENUS
exports.getAllMenus = catchAsync(async (req, res) => {
  const filter = req.params.storeId ? { restaurant: req.params.storeId } : {};
  const menu = await Menu.find(filter).populate("menu.items");

  res.status(200).json({
    status: "success",
    count: menu.length,
    data: menu,
  });
});

// CREATE MENU CATEGORY (merges into existing restaurant Menu doc if present)
exports.createMenu = catchAsync(async (req, res, next) => {
  const restaurantId = req.params.storeId || req.body.restaurant;
  const incomingCategories = Array.isArray(req.body.menu)
    ? req.body.menu
    : req.body.category
      ? [{ category: req.body.category, items: [] }]
      : [];

  if (!restaurantId) {
    return next(new ErrorHandler("Restaurant ID is required", 400));
  }

  let menuDoc = await Menu.findOne({ restaurant: restaurantId });

  if (menuDoc) {
    for (const catObj of incomingCategories) {
      const catName = (catObj.category || "").trim();
      if (!catName) continue;
      const exists = menuDoc.menu.some(
        (c) => c.category.toLowerCase() === catName.toLowerCase()
      );
      if (!exists) {
        menuDoc.menu.push({ category: catName, items: catObj.items || [] });
      }
    }
    await menuDoc.save();
    await menuDoc.populate("menu.items");
    return res.status(200).json({
      status: "success",
      data: menuDoc,
    });
  }

  const created = await Menu.create({
    restaurant: restaurantId,
    menu: incomingCategories,
  });

  res.status(201).json({
    status: "success",
    data: created,
  });
});

// DELETE MENU (supports deleting whole Menu doc OR a single category via ?category=)
exports.deleteMenu = catchAsync(async (req, res, next) => {
  const categoryName = req.query.category;

  if (categoryName) {
    const menuDoc = await Menu.findById(req.params.menuId);
    if (!menuDoc) {
      return next(new ErrorHandler("No document found with that ID", 404));
    }
    menuDoc.menu = menuDoc.menu.filter(
      (c) => c.category.toLowerCase() !== categoryName.toLowerCase()
    );
    await menuDoc.save();
    return res.status(200).json({
      status: "success",
      data: menuDoc,
    });
  }

  const menu = await Menu.findByIdAndDelete(req.params.menuId);
  if (!menu) {
    return next(new ErrorHandler("No document found with that ID", 404));
  }

  res.status(204).json({
    status: "success",
  });
});

// ADD ITEM TO MENU
exports.addItemToMenu = catchAsync(async (req, res, next) => {
  const { category, foodItemId } = req.body;
  const menuId = req.params.menuId;

  if (!menuId) {
    return next(new ErrorHandler("Menu ID is required", 400));
  }

  const menu = await Menu.findById(menuId);
  if (!menu) {
    return next(new ErrorHandler("Menu not found", 404));
  }

  let cat = menu.menu.find(
    (c) => c.category.toLowerCase() === (category || "").trim().toLowerCase()
  );
  if (!cat) {
    cat = { category: (category || "Specials").trim(), items: [] };
    menu.menu.push(cat);
  }

  if (!cat.items.some((id) => String(id) === String(foodItemId))) {
    cat.items.push(foodItemId);
  }

  await menu.save();
  await menu.populate("menu.items");

  res.status(200).json({
    status: "success",
    data: menu,
  });
});

/**
 * Suggest complementary items from the same store based on courses currently in cart.
 */
exports.getPairings = catchAsync(async (req, res) => {
  const storeId = req.params.storeId;
  const excludeIds = new Set(
    String(req.query.cartFoodIds || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  );

  const menuDoc = await Menu.findOne({ restaurant: storeId })
    .populate("menu.items")
    .lean();

  if (!menuDoc) {
    return res.status(200).json({ status: "success", pairings: [] });
  }

  const presentCourses = new Set();
  const candidates = [];

  for (const cat of menuDoc.menu || []) {
    for (const item of cat.items || []) {
      if (!item?._id) continue;
      const course = classifyCourse(cat.category, item.name);
      if (excludeIds.has(String(item._id))) {
        presentCourses.add(course);
      } else if (item.stock > 0) {
        candidates.push({ item, category: cat.category, course });
      }
    }
  }

  // Prefer courses not yet represented in the cart (sides/breads -> desserts -> starters)
  const priorityOrder = ["side", "dessert", "starter", "main"].filter(
    (c) => !presentCourses.has(c)
  );

  candidates.sort((a, b) => {
    const aIdx = priorityOrder.indexOf(a.course);
    const bIdx = priorityOrder.indexOf(b.course);
    const aScore = aIdx === -1 ? 99 : aIdx;
    const bScore = bIdx === -1 ? 99 : bIdx;
    return aScore - bScore || a.item.price - b.item.price;
  });

  const reasonForCourse = (course) => {
    if (course === "side") return "Pairs great with mains";
    if (course === "dessert") return "Sweet finish";
    if (course === "starter") return "Popular starter";
    return "Kitchen favorite";
  };

  const pairings = candidates.slice(0, 4).map((c) => ({
    ...c.item,
    category: c.category,
    pairingReason: reasonForCourse(c.course),
  }));

  res.status(200).json({ status: "success", pairings });
});

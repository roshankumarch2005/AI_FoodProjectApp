const Fooditem = require("../models/foodItem");
const Menu = require("../models/menu");
const ErrorHandler = require("../utils/errorHandler");
const catchAsync = require("../middlewares/catchAsyncErrors");
const { estimateDishNutrition } = require("../services/nutritionEstimator.service");

exports.getAllFoodItems = catchAsync(async (req, res) => {
  let restaurantId = {};
  if (req.params.storeId) {
    restaurantId = { restaurant: req.params.storeId };
  }

  const foodItems = await Fooditem.find(restaurantId).populate("restaurant");
  res.status(200).json({
    status: "success",
    results: foodItems.length,
    data: foodItems,
  });
});

exports.createFoodItem = catchAsync(async (req, res) => {
  const body = { ...req.body };
  if (body.imageUrl) {
    body.images = [
      {
        public_id: "default",
        url: body.imageUrl,
      },
    ];
    delete body.imageUrl;
  }

  if (!Array.isArray(body.images) || body.images.length === 0) {
    body.images = [
      {
        public_id: "default",
        url: "/images/images.png",
      },
    ];
  }

  if (!body.nutrition || !body.nutrition.calories) {
    body.nutrition = estimateDishNutrition({
      name: body.name,
      category: body.category || "",
      description: body.aiDescription || body.description || "",
      price: body.price,
    });
  }

  const fooditem = await Fooditem.create(body);
  res.status(201).json({
    status: "success",
    data: fooditem,
  });
});

exports.getFoodItem = catchAsync(async (req, res, next) => {
  const foodItem = await Fooditem.findById(req.params.foodId);

  if (!foodItem) {
    return next(new ErrorHandler("No foodItem found with that ID", 404));
  }

  res.status(200).json({
    status: "success",
    data: foodItem,
  });
});

exports.updateFoodItem = catchAsync(async (req, res, next) => {
  const foodItem = await Fooditem.findByIdAndUpdate(
    req.params.foodId,
    req.body,
    {
      new: true,
      runValidators: true,
    }
  );

  if (!foodItem) {
    return next(new ErrorHandler("No document found with that ID", 404));
  }

  res.status(200).json({
    status: "success",
    data: foodItem,
  });
});

exports.deleteFoodItem = catchAsync(async (req, res, next) => {
  const foodItem = await Fooditem.findByIdAndDelete(req.params.foodId);

  if (!foodItem) {
    return next(new ErrorHandler("No document found with that ID", 404));
  }

  // Pull deleted item reference out of any Menu category arrays
  await Menu.updateMany(
    { "menu.items": foodItem._id },
    { $pull: { "menu.$[].items": foodItem._id } }
  );

  res.status(204).json({
    status: "success",
  });
});

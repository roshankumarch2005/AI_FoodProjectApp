const Cart = require("../models/cartModel");
const FoodItem = require("../models/foodItem");
const Restaurant = require("../models/restaurant");

const POPULATE_CART_OPTIONS = [
  { path: "items.foodItem", select: "name price images stock description nutrition aiAllergens" },
  { path: "restaurant", select: "name address isVeg" },
];

async function fetchPopulatedCart(userId) {
  return Cart.findOne({ user: userId }).populate(POPULATE_CART_OPTIONS);
}

async function addItemToCart(req, res) {
  const userId = req.user._id;
  const { foodItemId, restaurantId, quantity } = req.body;
  const parsedQty = Number(quantity);

  try {
    if (!foodItemId || !restaurantId || !Number.isFinite(parsedQty) || parsedQty < 1) {
      return res.status(400).json({
        message: "Valid foodItemId, restaurantId, and quantity are required",
      });
    }

    const foodItem = await FoodItem.findById(foodItemId);
    if (!foodItem) {
      return res.status(404).json({ message: "Food item not found" });
    }

    if (foodItem.stock < parsedQty) {
      return res.status(400).json({
        message: `Only ${foodItem.stock} left in stock for '${foodItem.name}'`,
      });
    }

    const restaurant = await Restaurant.findById(restaurantId);
    if (!restaurant) {
      return res.status(404).json({ message: "Restaurant not found" });
    }

    let cart = await Cart.findOne({ user: userId });

    if (cart) {
      if (cart.restaurant && cart.restaurant.toString() !== restaurantId.toString()) {
        await Cart.deleteOne({ _id: cart._id });
        cart = new Cart({
          user: userId,
          restaurant: restaurantId,
          items: [{ foodItem: foodItemId, quantity: parsedQty }],
        });
      } else {
        const itemIndex = cart.items.findIndex(
          (item) => item.foodItem.toString() === foodItemId.toString()
        );
        if (itemIndex > -1) {
          const nextQty = cart.items[itemIndex].quantity + parsedQty;
          if (foodItem.stock < nextQty) {
            return res.status(400).json({
              message: `Exceeded stock limit (${foodItem.stock} available)`,
            });
          }
          cart.items[itemIndex].quantity = nextQty;
        } else {
          cart.items.push({ foodItem: foodItemId, quantity: parsedQty });
        }
      }
    } else {
      cart = new Cart({
        user: userId,
        restaurant: restaurantId,
        items: [{ foodItem: foodItemId, quantity: parsedQty }],
      });
    }

    await cart.save();
    const updatedCart = await fetchPopulatedCart(userId);

    res.status(200).json({ message: "Cart updated", cart: updatedCart });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
}

async function updateCartItemQuantity(req, res) {
  const userId = req.user._id;
  const { foodItemId, quantity } = req.body;
  const parsedQty = Number(quantity);

  try {
    if (!foodItemId || !Number.isFinite(parsedQty) || parsedQty < 1) {
      return res.status(400).json({
        message: "Valid foodItemId and quantity are required",
      });
    }

    const foodItem = await FoodItem.findById(foodItemId);
    if (!foodItem) {
      return res.status(404).json({ message: "Food item not found" });
    }
    if (foodItem.stock < parsedQty) {
      return res.status(400).json({
        message: `Exceeded stock limit (${foodItem.stock} available)`,
      });
    }

    const cart = await Cart.findOne({ user: userId });
    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    const itemIndex = cart.items.findIndex(
      (item) => item.foodItem.toString() === foodItemId.toString()
    );
    if (itemIndex === -1) {
      return res.status(404).json({ message: "Food item not found in cart" });
    }

    cart.items[itemIndex].quantity = parsedQty;
    await cart.save();

    const updatedCart = await fetchPopulatedCart(userId);

    res
      .status(200)
      .json({ message: "Cart item quantity updated", cart: updatedCart });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
}

async function deleteCartItem(req, res) {
  const userId = req.user._id;
  const { foodItemId } = req.body;

  try {
    const cart = await Cart.findOne({ user: userId });
    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    const itemIndex = cart.items.findIndex(
      (item) => item.foodItem.toString() === foodItemId.toString()
    );
    if (itemIndex === -1) {
      return res.status(404).json({ message: "Food item not found in cart" });
    }

    cart.items.splice(itemIndex, 1);

    if (cart.items.length === 0) {
      await Cart.deleteOne({ _id: cart._id });
      return res.status(200).json({
        message: "Cart deleted",
        cart: { items: [], restaurant: {} },
      });
    }

    await cart.save();
    const updatedCart = await fetchPopulatedCart(userId);

    res.status(200).json({ message: "Cart item deleted", cart: updatedCart });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
}

async function getCartItem(req, res) {
  const userId = req.user._id;
  try {
    const cart = await fetchPopulatedCart(userId);

    if (!cart) {
      return res.status(200).json({
        status: "success",
        data: { items: [], restaurant: {} },
      });
    }

    return res.status(200).json({ status: "success", data: cart });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
}

/**
 * Atomically load a curated Feast Planner bundle from a single restaurant into cart.
 */
async function addBundleToCart(req, res) {
  const userId = req.user._id;
  const { restaurantId, items } = req.body || {};

  try {
    if (!restaurantId || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        message: "restaurantId and non-empty items array are required",
      });
    }

    const restaurant = await Restaurant.findById(restaurantId);
    if (!restaurant) {
      return res.status(404).json({ message: "Restaurant not found" });
    }

    const validatedItems = [];
    for (const entry of items) {
      const qty = Math.max(1, Number(entry.quantity) || 1);
      const food = await FoodItem.findById(entry.foodItemId);
      if (!food) {
        return res.status(404).json({ message: "One of the combo dishes no longer exists" });
      }
      if (food.stock < qty) {
        return res.status(400).json({
          message: `Insufficient stock for '${food.name}' (${food.stock} available)`,
        });
      }
      validatedItems.push({ foodItem: food._id, quantity: qty });
    }

    await Cart.deleteMany({ user: userId });
    const cart = new Cart({
      user: userId,
      restaurant: restaurantId,
      items: validatedItems,
    });
    await cart.save();

    const populated = await fetchPopulatedCart(userId);
    res.status(200).json({
      message: "Feast combo loaded into your cart",
      cart: populated,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
}

module.exports = {
  addItemToCart,
  addBundleToCart,
  updateCartItemQuantity,
  deleteCartItem,
  getCartItem,
};

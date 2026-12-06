const mongoose = require("mongoose");

const ORDER_STATUSES = [
  "Processing",
  "Confirmed",
  "Preparing",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
];

const orderSchema = mongoose.Schema({
  deliveryInfo: {
    address: {
      type: String,
      required: true,
    },
    city: {
      type: String,
      required: true,
    },
    phoneNo: {
      type: String,
      required: true,
    },
    postalCode: {
      type: String,
      required: true,
    },
    country: {
      type: String,
      required: true,
    },
  },
  deliveryNotes: {
    type: String,
    default: "",
    maxlength: 250,
  },
  restaurant: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Restaurant",
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: "User",
  },
  orderItems: [
    {
      name: {
        type: String,
        required: true,
      },
      quantity: {
        type: Number,
        required: true,
      },
      image: {
        type: String,
        required: true,
      },
      price: {
        type: Number,
        required: true,
      },
      fooditem: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        ref: "FoodItem",
      },
    },
  ],
  paymentInfo: {
    id: {
      type: String,
      index: { sparse: true },
    },
    status: {
      type: String,
    },
  },
  paidAt: {
    type: Date,
  },
  couponCode: {
    type: String,
    default: "",
  },
  discountAmount: {
    type: Number,
    default: 0.0,
  },
  itemsPrice: {
    type: Number,
    required: true,
    default: 0.0,
  },
  taxPrice: {
    type: Number,
    default: 0.0,
  },
  deliveryCharge: {
    type: Number,
    default: 0.0,
  },
  finalTotal: {
    type: Number,
    required: true,
    default: 0.0,
  },
  orderStatus: {
    type: String,
    enum: ORDER_STATUSES,
    required: true,
    default: "Processing",
  },
  statusHistory: [
    {
      status: { type: String, enum: ORDER_STATUSES },
      at: { type: Date, default: Date.now },
    },
  ],
  deliveredAt: {
    type: Date,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// Verify and decrement stock ONLY when creating a new order (not on status updates)
orderSchema.pre("save", async function (next) {
  if (!this.isNew) {
    return next();
  }

  try {
    for (const orderItem of this.orderItems) {
      const foodItem = await mongoose
        .model("FoodItem")
        .findById(orderItem.fooditem);
      if (!foodItem) {
        throw new Error("Food item not found.");
      }

      if (foodItem.stock < orderItem.quantity) {
        throw new Error(
          `Insufficient stock for '${orderItem.name}' in this order.`
        );
      }

      foodItem.stock -= orderItem.quantity;
      await foodItem.save();
    }

    if (!this.statusHistory || this.statusHistory.length === 0) {
      this.statusHistory = [{ status: this.orderStatus || "Processing", at: new Date() }];
    }

    next();
  } catch (error) {
    next(error);
  }
});

module.exports = mongoose.model("Order", orderSchema);
module.exports.ORDER_STATUSES = ORDER_STATUSES;

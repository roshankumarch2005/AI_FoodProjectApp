const mongoose = require("mongoose");

const couponSchema = new mongoose.Schema({
  couponName: {
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    trim: true,
  },
  subTitle: {
    type: String,
    required: true,
    trim: true,
  },
  minAmount: {
    type: Number,
    required: true,
    min: 0,
  },
  maxDiscount: {
    type: Number,
    min: 0,
  },
  discount: {
    type: Number,
    required: true,
    min: 1,
    max: 90,
  },
  details: {
    type: String,
    required: true,
    trim: true,
  },
  expire: {
    type: Date,
    required: true,
  },
});

module.exports = mongoose.model("coupon", couponSchema);

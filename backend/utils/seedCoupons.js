const mongoose = require("mongoose");
const Coupon = require("../models/couponModel");
const { loadEnv } = require("./env");

loadEnv();

const STARTER_COUPONS = [
  {
    couponName: "WELCOME20",
    subTitle: "20% OFF on orders ₹199+",
    minAmount: 199,
    discount: 20,
    maxDiscount: 120,
    details: "Get 20% off up to ₹120 on orders above ₹199.",
    expire: new Date("2027-12-31T23:59:59Z"),
  },
  {
    couponName: "FEAST25",
    subTitle: "25% OFF on Feast orders ₹499+",
    minAmount: 499,
    discount: 25,
    maxDiscount: 200,
    details: "Save 25% up to ₹200 + Free Delivery on orders of ₹499 or more.",
    expire: new Date("2027-12-31T23:59:59Z"),
  },
  {
    couponName: "SNACK15",
    subTitle: "15% OFF on Quick Bites ₹149+",
    minAmount: 149,
    discount: 15,
    maxDiscount: 75,
    details: "Flat 15% off up to ₹75 on snacks and meals above ₹149.",
    expire: new Date("2027-12-31T23:59:59Z"),
  },
];

async function run() {
  await mongoose.connect(process.env.DB_LOCAL_URI);
  for (const coupon of STARTER_COUPONS) {
    await Coupon.updateOne(
      { couponName: coupon.couponName },
      { $setOnInsert: coupon },
      { upsert: true }
    );
  }
  const count = await Coupon.countDocuments();
  console.log("Coupons ready in MongoDB:", count);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

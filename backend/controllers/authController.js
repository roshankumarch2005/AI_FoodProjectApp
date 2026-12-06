const User = require("../models/user");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { promisify } = require("util");

const ErrorHandler = require("../utils/errorHandler");
const Email = require("../utils/email");
const catchAsyncErrors = require("../middlewares/catchAsyncErrors");
const sendToken = require("../utils/sendToken");
const cloudinary = require("../config/cloudinary");


// Register user
exports.signup = catchAsyncErrors(async (req, res, next) => {

  const { name, email, password, passwordConfirm, phoneNumber } = req.body;

  let avatar = {};

  // If avatar not provided OR default avatar
  if (!req.body.avatar || req.body.avatar === "/images/images.png") {

    avatar = {
      public_id: "default",
      url: "/images/images.png",
    };

  } else {

    const result = await cloudinary.uploader.upload(req.body.avatar, {
      folder: "avatars",
      width: 150,
      crop: "scale",
    });

    avatar = {
      public_id: result.public_id,
      url: result.secure_url,
    };
  }

  const user = await User.create({
    name,
    email,
    password,
    passwordConfirm,
    phoneNumber,
    avatar,
  });

  sendToken(user, 200, res);

});


// Login
exports.login = catchAsyncErrors(async (req, res, next) => {

  const { email, password } = req.body;

  if (!email || !password) {
    return next(new ErrorHandler("Please enter email & password", 400));
  }

  const user = await User.findOne({ email }).select("+password");

  if (!user) {
    return next(new ErrorHandler("Invalid Email or Password", 401));
  }

  const isPasswordMatched = await user.correctPassword(password, user.password);

  if (!isPasswordMatched) {
    return next(new ErrorHandler("Invalid Email or Password", 401));
  }

  sendToken(user, 200, res);

});


// Protect Route
exports.protect = catchAsyncErrors(async (req, res, next) => {

  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    token = req.headers.authorization.split(" ")[1];
  } 
  else if (req.cookies.jwt) {
    token = req.cookies.jwt;
  }

  if (!token) {
    return next(
      new ErrorHandler(
        "You are not logged in! Please log in to get access.",
        401
      )
    );
  }

  const decoded = await promisify(jwt.verify)(token, process.env.JWT_SECRET);

  const currentUser = await User.findById(decoded.id);

if (!currentUser) {
  return next(
    new ErrorHandler(
      "User no longer exists. Please login again.",
      401
    )
  );
}

  if (currentUser.changedPasswordAfter(decoded.iat)) {

    return next(
      new ErrorHandler(
        "User recently changed password ! please log in again.",
        404
      )
    );
  }

  req.user = currentUser;

  next();
});


// Get profile
exports.getUserProfile = catchAsyncErrors(async (req, res, next) => {

  const user = await User.findById(req.user.id);

  res.status(200).json({
    success: true,
    user,
  });

});


// Update Password
exports.updatePassword = catchAsyncErrors(async (req, res, next) => {

  const { oldPassword, newPassword, newPasswordConfirm } = req.body;

  const user = await User.findById(req.user.id).select("+password");

  const isMatched = await user.correctPassword(oldPassword, user.password);

  if (!isMatched) {
    return next(new ErrorHandler("Old password is incorrect", 400));
  }

  user.password = newPassword;
  user.passwordConfirm = newPasswordConfirm;

  await user.save();

  res.status(200).json({
    success: true,
    message: "Password updated successfully",
  });

});


// Update Profile
exports.updateProfile = catchAsyncErrors(async (req, res, next) => {

  const newUserData = {
    name: req.body.name,
    email: req.body.email,
  };

  if (req.body.avatar && req.body.avatar !== "") {
    const user = await User.findById(req.user.id);

    const image_id = user?.avatar?.public_id;
    if (image_id && image_id !== "default") {
      await cloudinary.uploader.destroy(image_id);
    }

    const result = await cloudinary.uploader.upload(req.body.avatar, {
      folder: "avatars",
      width: 150,
      crop: "scale",
    });

    newUserData.avatar = {
      public_id: result.public_id,
      url: result.secure_url,
    };
  }

  await User.findByIdAndUpdate(req.user.id, newUserData, {
    new: true,
    runValidators: true,
  });

  res.status(200).json({
    success: true,
  });

});


// Forgot Password
exports.forgotPassword = catchAsyncErrors(async (req, res, next) => {

  const user = await User.findOne({ email: req.body.email });

  if (!user) {
    return next(new ErrorHandler("There is no user with email address .", 404));
  }

  const resetToken = user.createPasswordResetToken();

  await user.save({ validateBeforeSave: false });

  try {

    const resetURL = `${process.env.FRONTEND_URL}/users/resetPassword/${resetToken}`;

    await new Email(user, resetURL).sendPasswordReset();

    res.status(200).json({
      status: "success",
      message: "Token sent to email!",
    });

  } catch (err) {

    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;

    await user.save({ validateBeforeSave: false });

    return next(
      new ErrorHandler(
        "There was an error sending the email, try again later!",
        500
      )
    );
  }

});


// Reset Password
exports.resetPassword = catchAsyncErrors(async (req, res, next) => {

  const hashedToken = crypto
    .createHash("sha256")
    .update(req.params.token)
    .digest("hex");

  const user = await User.findOne({

    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: Date.now() },

  });

  if (!user) {
    return next(new ErrorHandler("Token is invalid or has expired", 400));
  }

  user.password = req.body.password;
  user.passwordConfirm = req.body.passwordConfirm;

  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;

  await user.save();

  sendToken(user, 200, res);

});


// Logout
exports.logout = catchAsyncErrors(async (req, res, next) => {
  res.cookie("jwt", null, sendToken.buildCookieOptions(new Date(Date.now())));

  res.status(200).json({
    success: true,
    message: "Logged out",
  });
});

// Toggle Favorite Restaurant or Dish
exports.toggleFavorite = catchAsyncErrors(async (req, res, next) => {
  const { type, id } = req.body || {};
  if (!id || !["restaurant", "dish"].includes(type)) {
    return next(
      new ErrorHandler("Valid type ('restaurant' | 'dish') and id are required", 400)
    );
  }

  const field = type === "restaurant" ? "favoriteRestaurants" : "favoriteDishes";
  const currentUser = await User.findById(req.user._id).select(field);
  const existing = (currentUser?.[field] || []).some((v) => String(v) === String(id));

  const updateOp = existing
    ? { $pull: { [field]: id } }
    : { $addToSet: { [field]: id } };

  const updated = await User.findByIdAndUpdate(req.user._id, updateOp, {
    new: true,
  }).select("favoriteRestaurants favoriteDishes dietaryPrefs");

  res.status(200).json({
    success: true,
    favorited: !existing,
    favoriteRestaurants: updated.favoriteRestaurants || [],
    favoriteDishes: updated.favoriteDishes || [],
  });
});

// Update Dietary Preferences
exports.updateDietaryPrefs = catchAsyncErrors(async (req, res) => {
  const { vegOnly, excludedAllergens } = req.body || {};
  const payload = {};
  if (typeof vegOnly === "boolean") {
    payload["dietaryPrefs.vegOnly"] = vegOnly;
  }
  if (Array.isArray(excludedAllergens)) {
    payload["dietaryPrefs.excludedAllergens"] = excludedAllergens.slice(0, 8).map(String);
  }

  const updated = await User.findByIdAndUpdate(
    req.user._id,
    { $set: payload },
    { new: true }
  ).select("dietaryPrefs");

  res.status(200).json({
    success: true,
    dietaryPrefs: updated.dietaryPrefs,
  });
});
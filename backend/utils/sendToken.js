const sendToken = (user, statusCode, res) => {
  const token = user.getJWTToken();
  const isProd = (process.env.NODE_ENV || "").toUpperCase() === "PRODUCTION";
  const expiresDays = Number(process.env.JWT_EXPIRES_TIME) || 7;

  const cookieOptions = {
    expires: new Date(Date.now() + expiresDays * 24 * 60 * 60 * 1000),
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
  };

  res.cookie("jwt", token, cookieOptions);

  user.password = undefined;

  res.status(statusCode).json({
    success: true,
    token,
    data: { user },
  });
};

module.exports = sendToken;

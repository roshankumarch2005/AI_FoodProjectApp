const buildCookieOptions = (expiresAt) => {
  const isProd =
    (process.env.NODE_ENV || "").toUpperCase() === "PRODUCTION" ||
    process.env.RENDER === "true";

  return {
    expires: expiresAt,
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
  };
};

const sendToken = (user, statusCode, res) => {
  const token = user.getJWTToken();
  const expiresDays = Number(process.env.JWT_EXPIRES_TIME) || 7;
  const cookieOptions = buildCookieOptions(
    new Date(Date.now() + expiresDays * 24 * 60 * 60 * 1000)
  );

  res.cookie("jwt", token, cookieOptions);

  user.password = undefined;

  res.status(statusCode).json({
    success: true,
    token,
    data: { user },
  });
};

sendToken.buildCookieOptions = buildCookieOptions;
module.exports = sendToken;

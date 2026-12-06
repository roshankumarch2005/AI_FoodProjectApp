const axios = require("axios");
const { parseJsonSafely } = require("./ai.service");

exports.analyzeReviewsWithAI = async (reviews = []) => {
  const recentReviews = reviews.slice(-40);
  const avgRating =
    recentReviews.length > 0
      ? recentReviews.reduce((s, r) => s + (Number(r.rating) || 0), 0) /
        recentReviews.length
      : 3;

  const fallback = {
    sentiment: avgRating >= 3.8 ? "positive" : avgRating < 2.6 ? "negative" : "mixed",
    summaryBullets: [
      `Based on ${reviews.length} customer reviews averaging ${avgRating.toFixed(1)}★.`,
      "Highlights freshness, portion value, and consistency.",
    ],
    topMentions: ["Taste", "Delivery", "Portion"],
  };

  if (!process.env.GROQ_API_KEY || recentReviews.length === 0) {
    return fallback;
  }

  try {
    const reviewLines = recentReviews.map(
      (review) => `[${review.rating}★] ${String(review.Comment || "").slice(0, 180)}`
    );

    const prompt = `
Analyze these restaurant customer reviews together and return ONLY valid JSON:
{
  "sentiment": "positive" | "negative" | "mixed",
  "summaryBullets": [
    "concise insight 1 (max 14 words)",
    "concise insight 2 (max 14 words)",
    "concise insight 3 (max 14 words)"
  ],
  "topMentions": ["keyword1", "keyword2", "keyword3", "keyword4"]
}

Reviews:
${reviewLines.join("\n")}
`;

    const response = await axios.post(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        model: process.env.GROQ_MODEL || "qwen/qwen3.8-27b",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.3,
        max_tokens: 280,
        response_format: { type: "json_object" },
      },
      {
        timeout: 15000,
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
          "Content-Type": "application/json",
        },
      }
    );

    const parsed = parseJsonSafely(response.data?.choices?.[0]?.message?.content);
    if (!parsed) {
      return fallback;
    }

    const sentiment = ["positive", "negative", "mixed"].includes(parsed.sentiment)
      ? parsed.sentiment
      : fallback.sentiment;

    return {
      sentiment,
      summaryBullets: Array.isArray(parsed.summaryBullets) && parsed.summaryBullets.length
        ? parsed.summaryBullets.slice(0, 4).map(String)
        : fallback.summaryBullets,
      topMentions: Array.isArray(parsed.topMentions)
        ? parsed.topMentions.slice(0, 6).map(String)
        : fallback.topMentions,
    };
  } catch (error) {
    console.error("AI Review Analysis Error:", error.response?.data || error.message);
    return fallback;
  }
};

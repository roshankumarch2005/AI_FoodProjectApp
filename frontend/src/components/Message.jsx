import React from "react";

const TONE_MAP = {
  danger: { bg: "#FEE2E2", border: "#FCA5A5", color: "#991B1B" },
  info: { bg: "#EEF2FF", border: "#C7D2FE", color: "#3730A3" },
  success: { bg: "#DCFCE7", border: "#86EFAC", color: "#166534" },
  warning: { bg: "#FEF3C7", border: "#FDE68A", color: "#92400E" },
};

export default function Message({ variant = "info", children }) {
  const palette = TONE_MAP[variant] || TONE_MAP.info;
  return (
    <div
      role="alert"
      style={{
        background: palette.bg,
        border: `1px solid ${palette.border}`,
        color: palette.color,
        padding: "12px 16px",
        borderRadius: "12px",
        fontSize: "0.9rem",
        fontWeight: 600,
        margin: "12px 0",
      }}
    >
      {children}
    </div>
  );
}

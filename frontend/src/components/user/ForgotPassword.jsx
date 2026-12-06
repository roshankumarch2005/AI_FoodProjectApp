import React, { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import api from "../../utils/api";

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const submitHandler = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data } = await api.post("/v1/users/forgetPassword", { email });
      toast.success(data.message || "Reset link sent to your email!");
      setSent(true);
    } catch (err) {
      toast.error(err.response?.data?.message || "Unable to send reset email");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="oi-auth-card">
      <h1 style={{ margin: "0 0 8px", fontFamily: "var(--font-display)", fontSize: "1.7rem" }}>
        Forgot Password
      </h1>
      <p style={{ margin: "0 0 20px", color: "var(--ink-secondary)", fontSize: "0.9rem" }}>
        Enter your registered email to receive a 10-minute reset link.
      </p>

      <form onSubmit={submitHandler}>
        <div className="oi-field">
          <label htmlFor="forgot_email">Email Address</label>
          <input
            id="forgot_email"
            type="email"
            className="oi-input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <button
          type="submit"
          className="oi-btn oi-btn-primary"
          style={{ width: "100%" }}
          disabled={submitting}
        >
          {submitting ? "Sending..." : sent ? "Resend Reset Link" : "Send Reset Link"}
        </button>
      </form>

      <div style={{ marginTop: "16px", textAlign: "center", fontSize: "0.86rem" }}>
        <Link to="/users/login" style={{ color: "var(--brand-hover)", fontWeight: 600 }}>
          Back to Sign In
        </Link>
      </div>
    </div>
  );
};

export default ForgotPassword;

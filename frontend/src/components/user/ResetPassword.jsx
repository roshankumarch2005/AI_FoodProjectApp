import React, { useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import api from "../../utils/api";
import { loginSuccess } from "../../redux/slices/userSlice";

const ResetPassword = () => {
  const { token } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submitHandler = async (e) => {
    e.preventDefault();
    if (password !== passwordConfirm) {
      toast.error("Passwords do not match");
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await api.patch(`/v1/users/resetPassword/${token}`, {
        password,
        passwordConfirm,
      });
      if (data?.token) {
        localStorage.setItem("token", data.token);
      }
      if (data?.data?.user) {
        dispatch(loginSuccess(data.data.user));
      }
      toast.success("Password updated!");
      navigate("/");
    } catch (err) {
      toast.error(err.response?.data?.message || "Invalid or expired token");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="oi-auth-card">
      <h1 style={{ margin: "0 0 8px", fontFamily: "var(--font-display)", fontSize: "1.7rem" }}>
        Set New Password
      </h1>
      <p style={{ margin: "0 0 20px", color: "var(--ink-secondary)", fontSize: "0.9rem" }}>
        Choose a strong password (minimum 6 characters).
      </p>

      <form onSubmit={submitHandler}>
        <div className="oi-field">
          <label htmlFor="new_pw">New Password</label>
          <input
            id="new_pw"
            type="password"
            minLength={6}
            className="oi-input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        <div className="oi-field">
          <label htmlFor="confirm_pw">Confirm Password</label>
          <input
            id="confirm_pw"
            type="password"
            minLength={6}
            className="oi-input"
            value={passwordConfirm}
            onChange={(e) => setPasswordConfirm(e.target.value)}
            required
          />
        </div>

        <button
          type="submit"
          className="oi-btn oi-btn-primary"
          style={{ width: "100%" }}
          disabled={submitting}
        >
          {submitting ? "Updating..." : "Update Password"}
        </button>
      </form>
    </div>
  );
};

export default ResetPassword;

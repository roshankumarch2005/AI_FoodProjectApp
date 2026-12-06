import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import { login } from "../../redux/actions/userActions";
import { clearErrors } from "../../redux/slices/userSlice";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { isAuthenticated, loading, error } = useSelector((state) => state.user);

  useEffect(() => {
    if (isAuthenticated) {
      toast.success("Signed in successfully");
      navigate("/");
    }

    if (error) {
      toast.error(error);
      dispatch(clearErrors());
    }
  }, [dispatch, isAuthenticated, error, navigate]);

  const submitHandler = (e) => {
    e.preventDefault();
    dispatch(login(email, password));
  };

  return (
    <div className="oi-auth-card">
      <h1 style={{ margin: "0 0 6px", fontFamily: "var(--font-display)", fontSize: "1.75rem" }}>
        Welcome back
      </h1>
      <p style={{ margin: "0 0 22px", color: "var(--ink-secondary)", fontSize: "0.9rem" }}>
        Sign in to manage your cart, track live orders, and review kitchens.
      </p>

      <form onSubmit={submitHandler}>
        <div className="oi-field">
          <label htmlFor="login_email">Email</label>
          <input
            id="login_email"
            type="email"
            className="oi-input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="oi-field">
          <label htmlFor="login_password">Password</label>
          <input
            id="login_password"
            type="password"
            className="oi-input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        <div style={{ textAlign: "right", marginBottom: "16px", fontSize: "0.84rem" }}>
          <Link to="/users/forgetPassword" style={{ color: "var(--brand-hover)", fontWeight: 600 }}>
            Forgot Password?
          </Link>
        </div>

        <button
          type="submit"
          className="oi-btn oi-btn-primary"
          style={{ width: "100%", padding: "11px" }}
          disabled={loading}
        >
          {loading ? "Signing In..." : "Sign In"}
        </button>
      </form>

      <div style={{ marginTop: "18px", textAlign: "center", fontSize: "0.86rem", color: "var(--ink-secondary)" }}>
        New to OrderIt?{" "}
        <Link to="/users/signup" style={{ color: "var(--brand-hover)", fontWeight: 700 }}>
          Create an account
        </Link>
      </div>
    </div>
  );
};

export default Login;

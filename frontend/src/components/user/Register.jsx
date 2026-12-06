import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import { register } from "../../redux/actions/userActions";
import { clearErrors } from "../../redux/slices/userSlice";

const Register = () => {
  const [user, setUser] = useState({
    name: "",
    email: "",
    password: "",
    passwordConfirm: "",
    phoneNumber: "",
  });

  const { name, email, password, passwordConfirm, phoneNumber } = user;

  const [avatar, setAvatar] = useState("");
  const [avatarPreview, setAvatarPreview] = useState("/images/images.png");

  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { isAuthenticated, error, loading } = useSelector((state) => state.user);

  useEffect(() => {
    if (isAuthenticated) {
      toast.success("Welcome to OrderIt!");
      navigate("/");
    }
    if (error) {
      toast.error(error);
      dispatch(clearErrors());
    }
  }, [dispatch, isAuthenticated, error, navigate]);

  const submitHandler = (e) => {
    e.preventDefault();

    if (password !== passwordConfirm) {
      toast.error("Passwords do not match");
      return;
    }

    dispatch(
      register({
        name,
        email,
        password,
        passwordConfirm,
        phoneNumber,
        avatar: avatar === "" ? "/images/images.png" : avatar,
      })
    );
  };

  const onChange = (e) => {
    if (e.target.name === "avatar") {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (reader.readyState === 2) {
          setAvatarPreview(reader.result);
          setAvatar(reader.result);
        }
      };
      reader.readAsDataURL(file);
    } else {
      setUser((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    }
  };

  return (
    <div className="oi-auth-card">
      <h1 style={{ margin: "0 0 6px", fontFamily: "var(--font-display)", fontSize: "1.75rem" }}>
        Create Account
      </h1>
      <p style={{ margin: "0 0 20px", color: "var(--ink-secondary)", fontSize: "0.9rem" }}>
        Join OrderIt for personalized meal discovery &amp; fast checkout.
      </p>

      <form onSubmit={submitHandler}>
        <div className="oi-field">
          <label htmlFor="name_field">Full Name</label>
          <input
            type="text"
            id="name_field"
            className="oi-input"
            name="name"
            value={name}
            onChange={onChange}
            required
          />
        </div>

        <div className="oi-field">
          <label htmlFor="email_field">Email</label>
          <input
            type="email"
            id="email_field"
            className="oi-input"
            name="email"
            value={email}
            onChange={onChange}
            required
          />
        </div>

        <div className="oi-field">
          <label htmlFor="phoneNumber_field">10-Digit Phone Number</label>
          <input
            type="tel"
            id="phoneNumber_field"
            className="oi-input"
            name="phoneNumber"
            pattern="[0-9]{10}"
            value={phoneNumber}
            onChange={onChange}
            required
          />
        </div>

        <div className="oi-field">
          <label htmlFor="password_field">Password</label>
          <input
            type="password"
            id="password_field"
            className="oi-input"
            name="password"
            minLength={6}
            value={password}
            onChange={onChange}
            required
          />
        </div>

        <div className="oi-field">
          <label htmlFor="passwordConfirm_field">Confirm Password</label>
          <input
            type="password"
            id="passwordConfirm_field"
            className="oi-input"
            name="passwordConfirm"
            minLength={6}
            value={passwordConfirm}
            onChange={onChange}
            required
          />
        </div>

        <div className="oi-field">
          <label htmlFor="customFile">Profile Photo (Optional)</label>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <img
              src={avatarPreview}
              alt="Avatar Preview"
              style={{ width: "44px", height: "44px", borderRadius: "999px", objectFit: "cover" }}
            />
            <input
              type="file"
              name="avatar"
              id="customFile"
              accept="image/*"
              onChange={onChange}
            />
          </div>
        </div>

        <button
          id="register_button"
          type="submit"
          className="oi-btn oi-btn-primary"
          style={{ width: "100%", padding: "11px" }}
          disabled={loading}
        >
          {loading ? "Creating Account..." : "Create Account"}
        </button>
      </form>

      <div style={{ marginTop: "18px", textAlign: "center", fontSize: "0.86rem", color: "var(--ink-secondary)" }}>
        Already have an account?{" "}
        <Link to="/users/login" style={{ color: "var(--brand-hover)", fontWeight: 700 }}>
          Sign In
        </Link>
      </div>
    </div>
  );
};

export default Register;

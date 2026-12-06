import React, { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { updateProfile, loadUser } from "../../redux/actions/userActions";
import { clearErrors, updateReset } from "../../redux/slices/userSlice";

const UpdateProfileForm = ({ user, loading }) => {
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [avatar, setAvatar] = useState("");
  const [avatarPreview, setAvatarPreview] = useState(
    user?.avatar?.url || "/images/images.png"
  );

  const dispatch = useDispatch();

  const submitHandler = (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.set("name", name);
    formData.set("email", email);
    formData.set("avatar", avatar);
    dispatch(updateProfile(formData));
  };

  const onChange = (e) => {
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
  };

  return (
    <form onSubmit={submitHandler} encType="multipart/form-data">
      <h1 style={{ margin: "0 0 18px", fontFamily: "var(--font-display)", fontSize: "1.65rem" }}>
        Update Profile
      </h1>

      <div className="oi-field">
        <label htmlFor="name_field">Name</label>
        <input
          type="text"
          id="name_field"
          className="oi-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </div>

      <div className="oi-field">
        <label htmlFor="email_field">Email</label>
        <input
          type="email"
          id="email_field"
          className="oi-input"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>

      <div className="oi-field">
        <label htmlFor="customFile">Profile Photo</label>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <img
            src={avatarPreview}
            alt="Avatar Preview"
            style={{ width: "48px", height: "48px", borderRadius: "999px", objectFit: "cover" }}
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

      <div style={{ display: "flex", gap: "10px" }}>
        <button type="submit" className="oi-btn oi-btn-primary" style={{ flex: 1 }} disabled={loading}>
          {loading ? "Saving..." : "Save Changes"}
        </button>
        <Link to="/users/me" className="oi-btn oi-btn-outline">
          Cancel
        </Link>
      </div>
    </form>
  );
};

const UpdateProfile = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { user, error, isUpdated, loading } = useSelector((state) => state.user);

  useEffect(() => {
    if (error) {
      toast.error(error);
      dispatch(clearErrors());
    }

    if (isUpdated) {
      toast.success("Profile updated");
      dispatch(loadUser());
      navigate("/users/me");
      dispatch(updateReset());
    }
  }, [dispatch, error, navigate, isUpdated]);

  return (
    <div className="oi-auth-card">
      <UpdateProfileForm
        key={user?._id || "empty"}
        user={user}
        loading={loading}
      />
    </div>
  );
};

export default UpdateProfile;

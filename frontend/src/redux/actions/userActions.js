import api from "../../utils/api";
import { clearCart } from "../slices/cartSlice";
import { fetchCartItems } from "./cartActions";
import {
  loginRequest,
  loginSuccess,
  loginFail,
  loadUserFail,
  logoutSuccess,
  logoutFail,
  updateRequest,
  updateSuccess,
  updateFail,
  updateFavoritesSuccess,
} from "../slices/userSlice";

export const login = (email, password) => async (dispatch) => {
  try {
    dispatch(loginRequest());
    const { data } = await api.post("/v1/users/login", {
      email,
      password,
    });
    if (data?.token) {
      localStorage.setItem("token", data.token);
    }
    dispatch(loginSuccess(data.data.user));
    dispatch(fetchCartItems());
  } catch (error) {
    dispatch(loginFail(error.response?.data?.message || "Login failed"));
  }
};

export const register = (userData) => async (dispatch) => {
  try {
    dispatch(loginRequest());
    const { data } = await api.post("/v1/users/signup", userData, {
      headers: { "Content-Type": "application/json" },
    });
    if (data?.token) {
      localStorage.setItem("token", data.token);
    }
    dispatch(loginSuccess(data.data.user));
  } catch (error) {
    dispatch(loginFail(error.response?.data?.message || "Registration failed"));
  }
};

export const loadUser = () => async (dispatch) => {
  const token = localStorage.getItem("token");
  if (!token) {
    dispatch(loadUserFail(null));
    return;
  }

  try {
    dispatch(loginRequest());
    const { data } = await api.get("/v1/users/me");
    dispatch(loginSuccess(data.user));
    dispatch(fetchCartItems());
  } catch (error) {
    if (error.response?.status === 401) {
      localStorage.removeItem("token");
    }
    dispatch(loadUserFail(null));
  }
};

export const updateProfile = (userData) => async (dispatch) => {
  try {
    dispatch(updateRequest());
    const { data } = await api.put("/v1/users/me/update", userData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    dispatch(updateSuccess(data.success));
  } catch (error) {
    dispatch(updateFail(error.response?.data?.message || "Update failed"));
  }
};

export const logout = () => async (dispatch) => {
  try {
    await api.get("/v1/users/logout");
    localStorage.removeItem("token");
    dispatch(clearCart());
    dispatch(logoutSuccess());
  } catch (error) {
    localStorage.removeItem("token");
    dispatch(clearCart());
    dispatch(logoutSuccess());
    dispatch(logoutFail(error.response?.data?.message));
  }
};

export const toggleFavoriteItem = (type, id) => async (dispatch) => {
  try {
    const { data } = await api.post("/v1/users/favorites/toggle", { type, id });
    dispatch(
      updateFavoritesSuccess({
        favoriteRestaurants: data.favoriteRestaurants,
        favoriteDishes: data.favoriteDishes,
      })
    );
    return data;
  } catch {
    const key = type === "restaurant" ? "oi_guest_fav_restaurants" : "oi_guest_fav_dishes";
    let list = [];
    try {
      list = JSON.parse(localStorage.getItem(key) || "[]");
    } catch {
      list = [];
    }
    const exists = list.includes(id);
    const next = exists ? list.filter((item) => item !== id) : [...list, id];
    localStorage.setItem(key, JSON.stringify(next));
    const payload = {
      favorited: !exists,
      guest: true,
      [type === "restaurant" ? "favoriteRestaurants" : "favoriteDishes"]: next,
    };
    dispatch(updateFavoritesSuccess(payload));
    return payload;
  }
};

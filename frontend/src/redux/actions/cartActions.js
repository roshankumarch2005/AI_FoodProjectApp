import { toast } from "react-toastify";
import api from "../../utils/api";
import {
  cartRequest,
  cartSuccess,
  cartFail,
  updateCartSuccess,
  removeCartSuccess,
  openCartDrawer,
} from "../slices/cartSlice";

export const fetchCartItems = () => async (dispatch) => {
  try {
    dispatch(cartRequest());
    const { data } = await api.get("/v1/eats/cart/get-cart");
    dispatch(cartSuccess(data.data));
  } catch (error) {
    if (error.response?.status === 404 || error.response?.status === 401) {
      dispatch(cartSuccess({ items: [], restaurant: {} }));
      return;
    }
    dispatch(cartFail(error.response?.data?.message || "Unable to fetch cart"));
  }
};

export const addItemToCart =
  (foodItemId, restaurantId, quantity = 1) =>
  async (dispatch) => {
    try {
      dispatch(cartRequest());
      const { data } = await api.post("/v1/eats/cart/add-to-cart", {
        foodItemId,
        restaurantId,
        quantity,
      });

      dispatch(cartSuccess(data.cart));
      toast.success("Added to cart");
    } catch (error) {
      const msg = error.response?.data?.message || "Unable to add item to cart";
      dispatch(cartFail(msg));
      toast.error(msg);
    }
  };

export const addBundleToCart = (restaurantId, items) => async (dispatch) => {
  try {
    dispatch(cartRequest());
    const { data } = await api.post("/v1/eats/cart/add-bundle", {
      restaurantId,
      items,
    });
    dispatch(cartSuccess(data.cart));
    dispatch(openCartDrawer());
    toast.success("Feast combo loaded into your cart!");
    return true;
  } catch (error) {
    const msg = error.response?.data?.message || "Unable to add combo to cart";
    dispatch(cartFail(msg));
    toast.error(msg);
    return false;
  }
};

export const updateCartQuantity = (foodItemId, quantity) => async (dispatch) => {
  try {
    const { data } = await api.post("/v1/eats/cart/update-cart-item", {
      foodItemId,
      quantity,
    });

    dispatch(updateCartSuccess(data.cart));
  } catch (error) {
    const msg = error.response?.data?.message || "Unable to update cart";
    dispatch(cartFail(msg));
    toast.error(msg);
  }
};

export const removeItemFromCart = (foodItemId) => async (dispatch) => {
  try {
    const { data } = await api.delete("/v1/eats/cart/delete-cart-item", {
      data: { foodItemId },
    });

    dispatch(removeCartSuccess(data));
  } catch (error) {
    const msg = error.response?.data?.message || "Unable to remove item";
    dispatch(cartFail(msg));
    toast.error(msg);
  }
};

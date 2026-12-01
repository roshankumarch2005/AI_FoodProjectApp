import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faIndianRupeeSign } from "@fortawesome/free-solid-svg-icons";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  addItemToCart,
  updateCartQuantity,
  removeItemFromCart,
} from "../redux/actions/cartActions";
import api from "../utils/api";
import { getMenus } from "../redux/actions/menuActions";

const Fooditem = ({ fooditem, restaurant }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { user } = useSelector((state) => state.user);
  const isAuthenticated = !!user;
  const { cartItems } = useSelector((state) => state.cart);

  const cartItem = cartItems.find(
    (item) => item.foodItem?._id === fooditem._id
  );
  const showButtons = Boolean(cartItem);
  const quantity = cartItem ? cartItem.quantity : 1;

  const decreaseQty = () => {
    if (quantity > 1) {
      dispatch(updateCartQuantity(fooditem._id, quantity - 1));
    } else {
      dispatch(removeItemFromCart(fooditem._id));
    }
  };

  const increaseQty = () => {
    if (quantity < fooditem.stock) {
      dispatch(updateCartQuantity(fooditem._id, quantity + 1));
    } else {
      toast.error("Exceeded stock limit");
    }
  };

  const addToCartHandler = () => {
    if (!isAuthenticated) {
      return navigate("/users/login");
    }
    dispatch(addItemToCart(fooditem._id, restaurant, 1));
  };

  return (
    <div className="col-sm-12 col-md-6 col-lg-3 my-3">
      <div className="card p-3 rounded">
        <img
          className="card-img-top mx-auto food-image"
          src={fooditem.images?.[0]?.url || "/images/placeholder.png"}
          alt={fooditem.name}
        />

        <div className="card-body d-flex flex-column">
          <h5 className="card-title">{fooditem.name}</h5>

          <p className="fooditem_des">{fooditem.description}</p>

          <p className="card-text">
            <FontAwesomeIcon icon={faIndianRupeeSign} size="xs" />
            {fooditem.price}
          </p>

          {!showButtons ? (
            (!isAuthenticated || user?.role !== "admin") && (
              <button
                id="cart_btn"
                className="btn btn-primary ml-4"
                disabled={fooditem.stock === 0}
                onClick={addToCartHandler}
              >
                Add to Cart
              </button>
            )
          ) : (
            <div className="stockCounter d-inline">
              <span className="btn btn-danger minus" onClick={decreaseQty}>
                -
              </span>

              <input
                type="number"
                className="form-control count d-inline"
                value={quantity}
                readOnly
              />

              <span className="btn btn-primary plus" onClick={increaseQty}>
                +
              </span>
            </div>
          )}

          <hr />

          <p>
            Status:
            <span className={fooditem.stock > 0 ? "greenColor" : "redColor"}>
              {fooditem.stock > 0 ? "In Stock" : "Out of Stock"}
            </span>
          </p>

          {isAuthenticated && user?.role === "admin" && (
            <button
              className="btn btn-danger btn-sm mt-2"
              onClick={async () => {
                if (!window.confirm("Delete this food item?")) return;

                try {
                  await api.delete(`/v1/eats/item/${fooditem._id}`);

                  if (restaurant) {
                    dispatch(getMenus(restaurant));
                  }
                } catch (err) {
                  console.error(err);
                  toast.error(
                    err.response?.data?.message || "Unable to delete item"
                  );
                }
              }}
            >
              Delete
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default Fooditem;

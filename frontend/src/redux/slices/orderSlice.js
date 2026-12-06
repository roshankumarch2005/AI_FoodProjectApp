import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  loading: false,
  error: null,
  order: null,
  orders: [],
};

const orderSlice = createSlice({
  name: "order",
  initialState,
  reducers: {
    clearErrors: (state) => {
      state.error = null;
    },
    createOrderRequest: (state) => {
      state.loading = true;
    },
    createOrderSuccess: (state, action) => {
      state.loading = false;
      state.order = action.payload;
    },
    createOrderFail: (state, action) => {
      state.loading = false;
      state.error = action.payload;
    },
    paymentRequest: (state) => {
      state.loading = true;
    },
    paymentSuccess: (state) => {
      state.loading = false;
    },
    paymentFail: (state, action) => {
      state.loading = false;
      state.error = action.payload;
    },
    myOrdersRequest: (state) => {
      state.loading = true;
    },
    myOrdersSuccess: (state, action) => {
      state.loading = false;
      state.orders = action.payload;
    },
    myOrdersFail: (state, action) => {
      state.loading = false;
      state.error = action.payload;
    },
    orderDetailsRequest: (state) => {
      state.loading = true;
    },
    orderDetailsSuccess: (state, action) => {
      state.loading = false;
      state.order = action.payload;
    },
    orderDetailsFail: (state, action) => {
      state.loading = false;
      state.error = action.payload;
    },
    updateOrderStatusLive: (state, action) => {
      if (state.order && String(state.order._id) === String(action.payload.orderId)) {
        state.order.orderStatus = action.payload.orderStatus;
        if (action.payload.statusHistory) {
          state.order.statusHistory = action.payload.statusHistory;
        }
        if (action.payload.deliveredAt) {
          state.order.deliveredAt = action.payload.deliveredAt;
        }
      }
    },
  },
});

export const {
  clearErrors,
  createOrderRequest,
  createOrderSuccess,
  createOrderFail,
  paymentRequest,
  paymentSuccess,
  paymentFail,
  myOrdersRequest,
  myOrdersSuccess,
  myOrdersFail,
  orderDetailsRequest,
  orderDetailsSuccess,
  orderDetailsFail,
  updateOrderStatusLive,
} = orderSlice.actions;

export default orderSlice.reducer;

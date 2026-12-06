import { createAsyncThunk } from "@reduxjs/toolkit";
import api from "../../utils/api";

export const getRestaurants = createAsyncThunk(
  "restaurants/getRestaurants",
  async (params = "", { rejectWithValue }) => {
    try {
      let keyword = "";
      let lat;
      let lng;

      if (typeof params === "string") {
        keyword = params;
      } else if (params && typeof params === "object") {
        keyword = params.keyword || "";
        lat = params.lat;
        lng = params.lng;
      }

      const queryObj = {};
      if (keyword.trim()) queryObj.keyword = keyword.trim();
      if (Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))) {
        queryObj.lat = Number(lat);
        queryObj.lng = Number(lng);
      }

      const { data } = await api.get("/v1/eats/stores", { params: queryObj });
      return {
        restaurants: data.restaurants || [],
        count: data.count || 0,
        referencePoint: data.referencePoint || null,
      };
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const createRestaurant = createAsyncThunk(
  "restaurants/createRestaurant",
  async (restaurantData, { rejectWithValue }) => {
    try {
      const { data } = await api.post("/v1/eats/stores", restaurantData);
      return data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const deleteRestaurant = createAsyncThunk(
  "restaurants/deleteRestaurant",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await api.delete(`/v1/eats/stores/${id}`);
      return { id, message: data.message };
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const analyzeReviews = createAsyncThunk(
  "restuarants/analyzeReviews",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await api.put(`/v1/ai/admin/restaurants/${id}/analyze`);
      return {
        restaurantId: id,
        aiData: data.aiData,
      };
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "AI failed");
    }
  }
);

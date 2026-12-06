import {createSlice} from "@reduxjs/toolkit"

const readGuestList = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) || "[]");
  } catch {
    return [];
  }
};

//create initialstate
const initialState ={
    user:null,
    loading:false,
    isAuthenticated:false,
    error:null,
    isUpdated:false,
    message: null,
    success:null,
    guestFavoriteRestaurants: readGuestList("oi_guest_fav_restaurants"),
    guestFavoriteDishes: readGuestList("oi_guest_fav_dishes"),
}


const userSlice = createSlice({
    name: "user",
    initialState,
    reducers:{
        //Login/register/load
        loginRequest:(state) =>{
            state.loading= true;
            state.isAuthenticated= false
        },
        loginSuccess :(state,action) =>{
            state.loading =false;
            state.isAuthenticated =true
            state.user = action.payload // store user data
        },
        loginFail: (state,action) =>{
            state.loading =false;
            state.isAuthenticated =false
            state.user = null
            state.error = action.payload
        },

        //LOAD user fail
        loadUserFail:(state,action) =>{
            state.loading =false;
            state.isAuthenticated =false
            state.user = null,
            state.error= action.payload
        },

    logoutSuccess: (state) => {
      state.loading = false;
      state.isAuthenticated = false;
      state.user = null;
    },
    updateFavoritesSuccess: (state, action) => {
      if (state.user && action.payload.favoriteRestaurants) {
        state.user.favoriteRestaurants = action.payload.favoriteRestaurants;
      }
      if (state.user && action.payload.favoriteDishes) {
        state.user.favoriteDishes = action.payload.favoriteDishes;
      }
      if (action.payload.guest) {
        if (action.payload.favoriteRestaurants) {
          state.guestFavoriteRestaurants = action.payload.favoriteRestaurants;
        }
        if (action.payload.favoriteDishes) {
          state.guestFavoriteDishes = action.payload.favoriteDishes;
        }
      }
    },

        //Logout fail
        logoutFail:(state,action)=>{
            state.error = action.payload
        },
        
        //Update Profile/ password
        updateRequest:(state) =>{
            state.loading =true;
        },
        updateSuccess:(state,action) =>{
            state.loading =false,
            state.isUpdated= action.payload
        },
        updateFail:(state,action)=>{
            state.loading =false,
            state.error= action.payload
        },
        updateReset:(state)=>{
            state.isUpdated=false;
        },

        //clear Error
        clearErrors:(state) =>{
            state.error = null
        }
    }

})


export const {
    loginRequest,
    loginSuccess,
    loginFail,
    loadUserFail,
    logoutSuccess,
  logoutFail,
  updateRequest,
  updateSuccess,
  updateFail,
  updateReset,
  clearErrors,
  updateFavoritesSuccess,
} = userSlice.actions;

export default userSlice.reducer
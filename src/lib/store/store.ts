import { configureStore } from "@reduxjs/toolkit";
import { routineApi } from "./api";

export const makeStore = () => configureStore({
  reducer: { [routineApi.reducerPath]: routineApi.reducer },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(routineApi.middleware),
});

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];

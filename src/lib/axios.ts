import axios from "axios";
import { useAuthStore } from "../stores/auth-store";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url as string | undefined;
    const isAuthRequest =
      requestUrl?.includes("/auth/login") || requestUrl?.includes("/auth/register");

    if (status === 401 && !isAuthRequest) {
      useAuthStore.getState().clearAuth();
    }

    return Promise.reject(error);
  }
);
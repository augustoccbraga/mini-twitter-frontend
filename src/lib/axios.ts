import axios from "axios";
import { useAuthStore } from "../stores/auth-store";
import { mockApi } from "./mock-api";

type ApiResponse<T> = {
  data: T;
};

type ApiClient = {
  get: <T>(url: string) => Promise<ApiResponse<T>>;
  post: <T>(url: string, data?: unknown) => Promise<ApiResponse<T>>;
  put: <T>(url: string, data?: unknown) => Promise<ApiResponse<T>>;
  delete: <T>(url: string) => Promise<ApiResponse<T>>;
};

const remoteApi = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

remoteApi.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

remoteApi.interceptors.response.use(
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

export const api =
  import.meta.env.VITE_USE_MOCK_API === "true"
    ? mockApi
    : (remoteApi as ApiClient);

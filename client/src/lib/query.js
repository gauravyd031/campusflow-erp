import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30000,
      retry: (count, error) => count < 1 && (!error?.response || error.response.status >= 500)
    },
    mutations: { retry: false }
  }
});

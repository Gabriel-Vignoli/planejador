"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { EditorProvider } from "@/components/editor/editor";
import { Toaster } from "@/components/ui/toaster";
import { ApiError } from "@/lib/client/data";

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: (count, error) =>
              count < 2 &&
              !(
                error instanceof ApiError &&
                error.status >= 400 &&
                error.status < 500
              ),
          },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <EditorProvider>{children}</EditorProvider>
      <Toaster />
    </QueryClientProvider>
  );
}

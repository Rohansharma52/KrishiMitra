import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Shell } from "@/components/Shell";
import { Loading } from "@/components/ui";
import { RequestError } from "@/lib/api";
import Home from "@/pages/Home";
import { AppProvider } from "@/state/app";

const Ask = lazy(() => import("@/pages/Ask"));
const Scan = lazy(() => import("@/pages/Scan"));
const Mandi = lazy(() => import("@/pages/Mandi"));
const FarmPage = lazy(() => import("@/pages/Farm"));
const WeatherPage = lazy(() => import("@/pages/Weather"));
const Schemes = lazy(() => import("@/pages/Schemes"));
const Calendar = lazy(() => import("@/pages/Calendar"));
const Account = lazy(() => import("@/pages/Account"));
const SignIn = lazy(() => import("@/pages/SignIn"));
const Register = lazy(() => import("@/pages/Register"));
const NotFound = lazy(() => import("@/pages/NotFound"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: (count, error) => count < 2 && !(error instanceof RequestError && error.status >= 400 && error.status < 500),
    },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppProvider>
        <BrowserRouter>
          <Shell>
            <ErrorBoundary>
              <Suspense fallback={<Loading />}>
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/ask" element={<Ask />} />
                  <Route path="/scan" element={<Scan />} />
                  <Route path="/mandi" element={<Mandi />} />
                  <Route path="/farm" element={<FarmPage />} />
                  <Route path="/weather" element={<WeatherPage />} />
                  <Route path="/schemes" element={<Schemes />} />
                  <Route path="/calendar" element={<Calendar />} />
                  <Route path="/account" element={<Account />} />
                  <Route path="/sign-in" element={<SignIn />} />
                  <Route path="/register" element={<Register />} />
                  <Route path="/login" element={<Navigate to="/sign-in" replace />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </ErrorBoundary>
          </Shell>
          <Toaster position="top-center" toastOptions={{ className: "!font-sans !text-base" }} />
        </BrowserRouter>
      </AppProvider>
    </QueryClientProvider>
  );
}

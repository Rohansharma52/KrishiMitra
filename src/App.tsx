import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { createBrowserRouter, Navigate, Outlet, RouterProvider } from "react-router-dom";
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

function Layout() {
  return (
    <>
      <Shell>
        <ErrorBoundary>
          {/* The fallback fills the screen so that the footer does not jump when a page arrives. */}
          <Suspense fallback={<div className="min-h-screen pt-28"><Loading /></div>}><Outlet /></Suspense>
        </ErrorBoundary>
      </Shell>
      <Toaster position="top-center" toastOptions={{ className: "!font-sans !text-base" }} />
    </>
  );
}

// A data router, because page transitions only run with one.
const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: "/", element: <Home /> },
      { path: "/ask", element: <Ask /> },
      { path: "/scan", element: <Scan /> },
      { path: "/mandi", element: <Mandi /> },
      { path: "/farm", element: <FarmPage /> },
      { path: "/weather", element: <WeatherPage /> },
      { path: "/schemes", element: <Schemes /> },
      { path: "/calendar", element: <Calendar /> },
      { path: "/account", element: <Account /> },
      { path: "/sign-in", element: <SignIn /> },
      { path: "/register", element: <Register /> },
      { path: "/login", element: <Navigate to="/sign-in" replace /> },
      { path: "*", element: <NotFound /> },
    ],
  },
]);

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppProvider><RouterProvider router={router} /></AppProvider>
    </QueryClientProvider>
  );
}

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { createBrowserRouter, Navigate, Outlet, RouterProvider } from "react-router-dom";
import { Toaster } from "sonner";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Shell } from "@/components/Shell";
import { Loading } from "@/components/ui";
import { RequestError } from "@/lib/api";
import Ask from "@/pages/Ask";
import Scan from "@/pages/Scan";
import Mandi from "@/pages/Mandi";
import FarmPage from "@/pages/Farm";
import WeatherPage from "@/pages/Weather";
import Schemes from "@/pages/Schemes";
import Calendar from "@/pages/Calendar";
import Home from "@/pages/Home";
import { AppProvider } from "@/state/app";

// The pages a farmer opens in the field come with the app. These are used once or rarely.
const Account = lazy(() => import("@/pages/Account"));
const SignIn = lazy(() => import("@/pages/SignIn"));
const Register = lazy(() => import("@/pages/Register"));
const Feedback = lazy(() => import("@/pages/Feedback"));
const Privacy = lazy(() => import("@/pages/Privacy"));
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
      { path: "/feedback", element: <Feedback /> },
      { path: "/privacy", element: <Privacy /> },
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

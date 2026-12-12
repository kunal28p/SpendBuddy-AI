import { lazy, Suspense, useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  NavLink,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  Wallet,
  LayoutGrid,
  Users,
  ChartColumn,
  Settings,
  Bell,
  Sparkles,
  ArrowLeftRight,
  Target,
  Moon,
  Plus,
  LogOut,
} from "lucide-react";
import { api, client, useData, Loading, Action } from "./core";
import Auth, { Profile, Inbox, Chat } from "./pages/Account";
import "./style.css";
const Dashboard = lazy(() => import("./pages/Dashboard")),
  Transactions = lazy(() => import("./pages/Transactions")),
  Groups = lazy(() => import("./pages/Groups")),
  Plans = lazy(() => import("./pages/Plans"));
const links = [
  ["dashboard", "Overview", LayoutGrid],
  ["transactions", "Transactions", ArrowLeftRight],
  ["groups", "Groups", Users],
  ["budgets", "Budgets & goals", Target],
  ["analytics", "Analytics", ChartColumn],
  ["companion", "SpendBuddy AI", Sparkles],
  ["notifications", "Notifications", Bell],
  ["profile", "Profile", Settings],
] as const;
function Root() {
  const { data: me, isPending, error } = useData("/me");
  const { pathname } = useLocation();
  const [note, set] = useState("");
  useEffect(() => {
    let t: number;
    function show(e: Event) {
      set((e as CustomEvent).detail);
      clearTimeout(t);
      t = window.setTimeout(() => set(""), 5000);
    }
    window.addEventListener("notice", show);
    return () => window.removeEventListener("notice", show);
  }, []);
  const brand = (
    <div className="brand">
      <Wallet />
      SpendBuddy
    </div>
  );
  return (
    <>
      {note && (
        <div
          role="alert"
          className="fixed z-50 bottom-5 left-1/2 -translate-x-1/2 bg-slate-900 text-white p-4 rounded-xl shadow-lg"
        >
          {note}
        </div>
      )}
      {isPending || error ? (
        <Loading error={error} />
      ) : !me ? (
        <Auth key={pathname} />
      ) : (
        <div className="lg:grid lg:grid-cols-[240px_1fr] min-h-screen">
          <aside className="bg-[#102936] p-3 lg:p-5 text-white">
            <div className="lg:sticky top-5">
              {brand}
              <nav className="flex overflow-auto lg:grid gap-1 lg:mt-8">
                {links.map(([url, name, Icon]) => (
                  <NavLink to={"/" + url} key={url}>
                    <Icon />
                    {name}
                  </NavLink>
                ))}
              </nav>
            </div>
          </aside>
          <main className="min-w-0 max-w-[1450px] w-full mx-auto p-4 md:p-8">
            <header className="row mb-7">
              <div>
                <small>{me.name} · Personal workspace</small>
                <h1>
                  {links.find(([url]) => pathname.startsWith("/" + url))?.[1]}
                </h1>
              </div>
              <div className="flex gap-2">
                <Link className="btn" to="/transactions/new">
                  <Plus size={17} />
                  Add entry
                </Link>
                <button
                  className="soft"
                  aria-label="Toggle dark mode"
                  onClick={() =>
                    document.documentElement.classList.toggle("dark")
                  }
                >
                  <Moon size={17} />
                </button>
                <Action
                  run={async () => {
                    await api("/logout", {});
                    client.clear();
                    location.assign("/login");
                  }}
                >
                  <LogOut size={17} />
                  Log out
                </Action>
              </div>
            </header>
            <Suspense fallback={<Loading />}>
              <Routes>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/analytics" element={<Dashboard analytics />} />
                <Route path="/transactions/*" element={<Transactions />} />
                <Route path="/groups/*" element={<Groups me={me} />} />
                <Route path="/budgets" element={<Plans />} />
                <Route path="/profile" element={<Profile me={me} />} />
                <Route path="/notifications" element={<Inbox />} />
                <Route path="/companion" element={<Chat />} />
                <Route
                  path="*"
                  element={<Navigate to="/dashboard" replace />}
                />
              </Routes>
            </Suspense>
          </main>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <QueryClientProvider client={client}>
      <Root />
    </QueryClientProvider>
  </BrowserRouter>,
);

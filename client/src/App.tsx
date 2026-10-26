import { useCallback, useEffect, useRef, useState } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import { Header } from "./shared/components/Header";
import { Footer } from "./shared/components/Footer";
import { AuthModal } from "./features/auth/AuthModal";
import { CatalogView, type Product } from "./features/catalog/CatalogView";
import { ProductDetailView } from "./features/catalog/ProductDetailView";
import { CartView } from "./features/cart/CartView";
import { CheckoutView } from "./features/checkout/CheckoutView";
import { AnalyticsDashboard } from "./features/analytics/AnalyticsDashboard";
import { HomeView } from "./features/home/HomeView";
import { UsersView } from "./features/users/UsersView";
import { AdminProductsView } from "./features/products/AdminProductsView";
import { OrdersView } from "./features/orders/OrdersView";
import { SettingsView } from "./features/settings/SettingsView";
import { AdminAssistantView } from "./features/assistant/AdminAssistantView";
import { PageSkeleton } from "./shared/components/PageSkeleton";
import {
  API_URL,
  apiFetch,
  refreshSession,
  setAccessToken,
} from "./shared/api";

interface FunnelRow {
  step_name: string;
  unique_users: string | number;
}

interface User {
  id?: string | number;
  email: string;
  role: string;
}

const getSessionUuid = (): string => {
  let uuid = localStorage.getItem("session_uuid");
  if (!uuid) {
    uuid = "sess_" + Math.random().toString(36).substring(2, 15);
    localStorage.setItem("session_uuid", uuid);
  }
  return uuid;
};

const sessionUuid = getSessionUuid();

const getSavedCart = (): Product[] => {
  try {
    const savedCart = localStorage.getItem("cart");
    if (!savedCart) return [];
    const parsedCart: unknown = JSON.parse(savedCart);
    if (!Array.isArray(parsedCart)) return [];
    return parsedCart.filter(
      (item): item is Product =>
        item !== null &&
        typeof item === "object" &&
        ("id" in item && (typeof item.id === "string" || typeof item.id === "number")) &&
        "name" in item &&
        typeof item.name === "string" &&
        "price" in item &&
        (typeof item.price === "string" || typeof item.price === "number") &&
        "image_url" in item &&
        typeof item.image_url === "string" &&
        "category" in item &&
        typeof item.category === "string",
    );
  } catch (error) {
    console.error("Saved cart could not be loaded:", error);
    return [];
  }
};

interface AccessRouteProps {
  user: User | null;
  loading: boolean;
  roles?: string[];
  deniedRoles?: string[];
  children: React.ReactNode;
}

const AccessRoute = ({
  user,
  loading,
  roles,
  deniedRoles,
  children,
}: AccessRouteProps) => {
  const location = useLocation();
  if (loading) {
    return <PageSkeleton rows={2} />;
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (
    (roles && !roles.includes(user.role)) ||
    deniedRoles?.includes(user.role)
  ) {
    return <Navigate to="/" replace />;
  }
  return children;
};

const ProductRoute = ({
  products,
  onAddToCart,
  canAddToCart,
}: {
  products: Product[];
  onAddToCart: (product: Product) => void;
  canAddToCart: boolean;
}) => {
  const { productId } = useParams();
  const product = products.find((item) => String(item.id) === productId);
  if (!product) {
    return (
      <section className="mx-auto my-auto w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">Товар не найден</h1>
      </section>
    );
  }
  return (
    <ProductDetailView
      product={product}
      onAddToCart={onAddToCart}
      canAddToCart={canAddToCart}
    />
  );
};

function AppContent() {
  const [user, setUser] = useState<User | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [productsError, setProductsError] = useState("");
  const [cart, setCart] = useState<Product[]>(getSavedCart);
  const [analyticsData, setAnalyticsData] = useState<FunnelRow[]>([]);
  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem("dark_mode") === "true",
  );
  const [notification, setNotification] = useState("");

  const stepStartTime = useRef<number | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    localStorage.setItem("dark_mode", String(darkMode));
  }, [darkMode]);

  useEffect(() => {
    if (!notification) return;
    const timeout = window.setTimeout(() => setNotification(""), 4000);
    return () => window.clearTimeout(timeout);
  }, [notification]);

  useEffect(() => {
    try {
      localStorage.setItem("cart", JSON.stringify(cart));
    } catch (error) {
      console.error("Cart could not be saved:", error);
    }
  }, [cart]);

  useEffect(() => {
    if (user?.role !== "client") return;
    const script = document.createElement("script");
    script.id = "ecom-funnel-tracker";
    script.src = "/ecom-tracker.js";
    script.async = true;
    script.dataset.endpoint = `${API_URL}/api/telemetry`;
    script.dataset.sessionUuid = sessionUuid;
    document.head.appendChild(script);

    return () => {
      script.remove();
    };
  }, [user]);

  const trackStep = useCallback(
    async (stepName: string, eventType: string = "view") => {
      const now = Date.now();
      const timeSpent = stepStartTime.current
        ? Math.floor((now - stepStartTime.current) / 1000)
        : 0;
      stepStartTime.current = now;
      try {
        await apiFetch("/api/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionUuid,
            stepName,
            eventType,
            timeSpent,
          }),
        });
      } catch (error) {
        console.error("Funnel tracking failed:", error);
      }
    },
    [],
  );

  useEffect(() => {
    let isMounted = true;
    refreshSession()
      .then((session) => {
        if (isMounted) {
          if (session) {
            setProductsLoading(true);
            setUser(session.user);
          } else {
            setProductsLoading(false);
          }
        }
      })
      .catch((error: unknown) => {
        console.error("Session restore failed:", error);
        if (isMounted) setProductsLoading(false);
      })
      .finally(() => {
        if (isMounted) setSessionLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!user) return;

    let isMounted = true;
    apiFetch("/api/products")
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(
            `Products request failed with status ${response.status}`,
          );
        }
        const data: Product[] = await response.json();
        if (isMounted) {
          setProducts(data);
          setProductsError("");
        }
      })
      .catch((error: unknown) => {
        console.error("Products request failed:", error);
        if (isMounted)
          setProductsError("Не удалось загрузить каталог товаров.");
      })
      .finally(() => {
        if (isMounted) setProductsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [user]);

  useEffect(() => {
    const routeToStep: Record<string, string> = {
      "/catalog": "catalog",
      "/cart": "cart",
      "/checkout": "checkout_delivery",
    };
    const step = location.pathname.startsWith("/products/")
      ? "product"
      : routeToStep[location.pathname];
    if (step) void trackStep(step);
  }, [location.pathname, trackStep]);

  useEffect(() => {
    if (location.pathname !== "/analytics" || !user) return;
    void apiFetch("/api/analytics/funnel")
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(
            `Analytics request failed with status ${response.status}`,
          );
        }
        const data: FunnelRow[] = await response.json();
        setAnalyticsData(data);
      })
      .catch((error: unknown) =>
        console.error("Analytics request failed:", error),
      );
  }, [location.pathname, user]);

  const handleOrderSubmit = async (formData: {
    name: string;
    phone: string;
    address: string;
  }) => {
    void trackStep("checkout_payment", "complete");
    const items = [...cart.reduce((quantities, item) => {
      const productId = String(item.id);
      quantities.set(productId, (quantities.get(productId) ?? 0) + 1);
      return quantities;
    }, new Map<string, number>())].map(([productId, quantity]) => ({
      productId,
      quantity,
    }));

    try {
      const response = await apiFetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionUuid,
          customerName: formData.name,
          phone: formData.phone,
          address: formData.address,
          items,
        }),
      });
      if (!response.ok) {
        throw new Error(`Order request failed with status ${response.status}`);
      }
      void trackStep("success", "complete");
      setCart([]);
      navigate("/success");
    } catch (error) {
      console.error("Order submission failed:", error);
    }
  };

  const handleNavigate = (view: string) => {
    const paths: Record<string, string> = {
      home: "/",
      catalog: "/catalog",
      auth: "/login",
      cart: "/cart",
      checkout: "/checkout",
      analytics: "/analytics",
      users: "/users",
      products: "/admin/products",
      orders: "/admin/orders",
      settings: "/settings",
      assistant: "/admin/assistant",
    };
    navigate(paths[view] ?? "/");
  };

  const logout = async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch (error) {
      console.error("Logout failed:", error);
    } finally {
      setAccessToken(null);
      setUser(null);
      setCart([]);
      setProducts([]);
      setProductsLoading(false);
      navigate("/");
    }
  };

  const addToCart = (product: Product) => {
    setCart((currentCart) => [...currentCart, product]);
    void trackStep("cart", "click");
    setNotification("Товар добавлен в корзину.");
  };

  return (
    <div className="flex min-h-screen flex-col bg-linear-to-br from-sky-50 via-white to-indigo-50 font-sans text-slate-800">
      <Header
        user={user}
        cartCount={cart.length}
        onNavigate={handleNavigate}
        onLogout={logout}
      />
      {notification && (
        <div
          role="status"
          className="fixed right-3 top-20 z-[60] max-w-[calc(100vw-1.5rem)] rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 shadow-lg sm:right-6"
        >
          {notification}
        </div>
      )}

      <main className="flex min-w-0 flex-1 flex-col items-center justify-center">
        <div className="mx-auto flex min-w-0 w-full max-w-7xl flex-1 flex-col items-center justify-center">
          <Routes>
            <Route path="/" element={<HomeView />} />
            <Route
              path="/login"
              element={
                user ? (
                  <Navigate to="/catalog" replace />
                ) : (
                  <AuthModal
                    onLoginSuccess={(userData, registered) => {
                      setProductsLoading(true);
                      setUser(userData);
                    setNotification(
                      registered
                        ? "Аккаунт создан. Добро пожаловать!"
                        : "Вы успешно вошли в аккаунт.",
                    );
                    navigate("/catalog", { replace: true });
                  }}
                  />
                )
              }
            />
            <Route
              path="/catalog"
              element={
                <AccessRoute user={user} loading={sessionLoading}>
                  {productsLoading ? (
                    <PageSkeleton rows={6} />
                  ) : productsError ? (
                    <p
                      role="alert"
                      className="mx-auto my-auto rounded-2xl border border-red-100 bg-white p-6 text-center text-red-700 shadow-sm"
                    >
                      {productsError}
                    </p>
                  ) : (
                    <CatalogView
                      products={products}
                      onSelectProduct={(product) =>
                        navigate(`/products/${product.id}`)
                      }
                    />
                  )}
                </AccessRoute>
              }
            />
            <Route
              path="/products/:productId"
              element={
                <AccessRoute user={user} loading={sessionLoading}>
                  {productsLoading ? (
                    <PageSkeleton rows={1} />
                  ) : (
                    <ProductRoute
                      products={products}
                      onAddToCart={addToCart}
                      canAddToCart={user?.role !== "admin"}
                    />
                  )}
                </AccessRoute>
              }
            />
            <Route
              path="/cart"
              element={
                <AccessRoute
                  user={user}
                  loading={sessionLoading}
                  deniedRoles={["admin"]}
                >
                  <CartView
                    cart={cart}
                    onCheckout={() => navigate("/checkout")}
                  />
                </AccessRoute>
              }
            />
            <Route
              path="/checkout"
              element={
                <AccessRoute
                  user={user}
                  loading={sessionLoading}
                  deniedRoles={["admin"]}
                >
                  <CheckoutView onSubmitOrder={handleOrderSubmit} />
                </AccessRoute>
              }
            />
            <Route
              path="/success"
              element={
                <AccessRoute user={user} loading={sessionLoading}>
                  <section className="mx-auto my-auto w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 py-16 text-center shadow-sm">
                    <h1 className="mb-2 text-2xl font-bold text-emerald-700">
                      Заказ успешно оформлен!
                    </h1>
                    <p className="mb-6 text-slate-500">
                      Благодарим за покупку в Northstar Market.
                    </p>
                    <button
                      className="rounded-xl bg-sky-600 px-6 py-2.5 font-semibold text-white transition hover:bg-sky-700"
                      onClick={() => navigate("/orders")}
                    >
                      Отследить заказ
                    </button>
                  </section>
                </AccessRoute>
              }
            />
            <Route
              path="/analytics"
              element={
                <AccessRoute
                  user={user}
                  loading={sessionLoading}
                  roles={["admin", "analyst"]}
                >
                  <AnalyticsDashboard data={analyticsData} />
                </AccessRoute>
              }
            />
            <Route
              path="/users"
              element={
                <AccessRoute
                  user={user}
                  loading={sessionLoading}
                  roles={["admin"]}
                >
                  <UsersView />
                </AccessRoute>
              }
            />
            <Route
              path="/admin/products"
              element={
                <AccessRoute
                  user={user}
                  loading={sessionLoading}
                  roles={["admin"]}
                >
                  <AdminProductsView />
                </AccessRoute>
              }
            />
            <Route
              path="/admin/orders"
              element={
                <AccessRoute
                  user={user}
                  loading={sessionLoading}
                  roles={["admin"]}
                >
                  <OrdersView />
                </AccessRoute>
              }
            />
            <Route
              path="/orders"
              element={
                <AccessRoute user={user} loading={sessionLoading} roles={["client"]}>
                  <OrdersView personal />
                </AccessRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <AccessRoute user={user} loading={sessionLoading}>
                  <SettingsView darkMode={darkMode} onDarkModeChange={setDarkMode} />
                </AccessRoute>
              }
            />
            <Route
              path="/admin/assistant"
              element={
                <AccessRoute user={user} loading={sessionLoading} roles={["admin"]}>
                  <AdminAssistantView />
                </AccessRoute>
              }
            />
            <Route
              path="*"
              element={
                <section className="mx-auto my-auto w-full max-w-xl rounded-3xl border border-slate-200 bg-white px-8 py-16 text-center shadow-sm">
                  <h1 className="text-2xl font-bold text-slate-900">
                    Страница не найдена
                  </h1>
                  <button
                    className="mt-5 font-semibold text-sky-700 hover:text-sky-900"
                    onClick={() => navigate("/")}
                  >
                    На главную
                  </button>
                </section>
              }
            />
          </Routes>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}

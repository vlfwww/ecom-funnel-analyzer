import { useEffect, useMemo, useState } from "react";
import {
  BrowserRouter,
  Link,
  Navigate,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import {
  BarChart3,
  Eye,
  EyeOff,
  LayoutDashboard,
  FileText,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Package,
  Settings,
  ShoppingBag,
  Sun,
  UserRound,
  Users,
  X,
} from "lucide-react";
import {
  clearSession,
  getStoredUser,
  getTrackerSessionId,
  login as apiLogin,
  register as apiRegister,
  type User,
} from "./shared/api";
import { toast } from "sonner";
import { Button, EmptyState, Field, Input } from "./shared/ui";
import { Toaster } from "./components/ui/sonner";
import { HomePage } from "./features/home/HomePage";
import { CatalogPage } from "./features/catalog/CatalogPage";
import { ProductPage } from "./features/catalog/ProductPage";
import { CartPage } from "./features/cart/CartPage";
import { CheckoutPage } from "./features/checkout/CheckoutPage";
import { OrdersPage } from "./features/orders/OrdersPage";
import { AnalyticsPage } from "./features/analytics/AnalyticsPage";
import { ReportsPage } from "./features/analytics/ReportsPage";
import { HeatmapPage } from "./features/analytics/HeatmapPage";
import { AdminOrdersPage } from "./features/orders/AdminOrdersPage";
import { AdminProductsPage } from "./features/products/AdminProductsPage";
import { UsersPage } from "./features/users/UsersPage";
import { AssistantPage } from "./features/assistant/AssistantPage";
import { SettingsPage } from "./features/settings/SettingsPage";
import { ProfilePage } from "./features/profile/ProfilePage";

export type CartItem = {
  id: number;
  title: string;
  price: number;
  image_url: string;
  quantity: number;
};

function loadCart(): CartItem[] {
  try {
    const raw = localStorage.getItem("efa_cart");
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

type ThemeMode = "system" | "light" | "dark";

function isDarkTheme(mode: ThemeMode) {
  return (
    mode === "dark" ||
    (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches)
  );
}

function applyTheme(mode: ThemeMode) {
  document.documentElement.setAttribute("data-theme", isDarkTheme(mode) ? "dark" : "light");
}

function ThemeToggle({
  theme,
  setTheme,
}: {
  theme: ThemeMode;
  setTheme: (t: ThemeMode) => void;
}) {
  const dark = isDarkTheme(theme);
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={dark ? "Включить светлую тему" : "Включить тёмную тему"}
      title={dark ? "Светлая тема" : "Тёмная тема"}
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      {dark ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
    </button>
  );
}

function ShopLayout({
  user,
  cartCount,
  onLogout,
  theme,
  setTheme,
}: {
  user: User | null;
  cartCount: number;
  onLogout: () => void;
  theme: ThemeMode;
  setTheme: (t: ThemeMode) => void;
}) {
  const { pathname } = useLocation();
  const isAuth = pathname === "/auth";
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const links = (
    <>
      <NavLink to="/" end onClick={() => setMenuOpen(false)}>Главная</NavLink>
      <NavLink to="/catalog" onClick={() => setMenuOpen(false)}>Каталог</NavLink>
      {user ? <NavLink to="/cart" onClick={() => setMenuOpen(false)}>Корзина ({cartCount})</NavLink> : null}
      {user?.role === "client" ? <NavLink to="/orders" onClick={() => setMenuOpen(false)}>Мои заказы</NavLink> : null}
      {user && (user.role === "analyst" || user.role === "admin") ? (
        <NavLink to="/admin-panel" onClick={() => setMenuOpen(false)}>Админ-панель</NavLink>
      ) : null}
    </>
  );

  const account = user ? (
    <>
      <NavLink
        to={user.role === "client" ? "/profile" : "/admin-panel/profile"}
        className="topnav-profile"
        title="Профиль"
        onClick={() => setMenuOpen(false)}
      >
        {user.avatar_url ? (
          <img src={user.avatar_url} alt="" className="topnav-avatar" />
        ) : (
          <span className="topnav-avatar-fallback">
            {(user.first_name || user.login || "?").charAt(0).toUpperCase()}
          </span>
        )}
        <span className="muted topnav-profile-name">
          {[user.first_name, user.last_name].filter(Boolean).join(" ") || user.login}
        </span>
      </NavLink>
      <Button type="button" onClick={onLogout}>Выйти</Button>
    </>
  ) : (
    <>
      <NavLink to="/auth" onClick={() => setMenuOpen(false)}><Button type="button" variant="primary">Войти</Button></NavLink>
      <NavLink to="/auth?mode=register" onClick={() => setMenuOpen(false)}><Button type="button">Зарегистрироваться</Button></NavLink>
    </>
  );

  return (
    <div className="shop-shell">
      <header className={`topnav${isAuth ? " is-auth" : ""}${menuOpen ? " is-open" : ""}`}>
        <Link to="/" className="brand">NIT Shop</Link>
        {!isAuth ? (
          <>
            <nav className="links" aria-label="Основная навигация">{links}</nav>
            <div className="topnav-tools">
              <ThemeToggle theme={theme} setTheme={setTheme} />
              <div className="topnav-account">{account}</div>
              <button
                type="button"
                className="nav-burger"
                aria-label={menuOpen ? "Закрыть меню" : "Открыть меню"}
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((open) => !open)}
              >
                {menuOpen ? <X size={18} aria-hidden /> : <Menu size={18} aria-hidden />}
              </button>
            </div>
            <nav className="nav-drawer" aria-label="Мобильная навигация">
              {links}
              <div className="nav-drawer-account">{account}</div>
            </nav>
          </>
        ) : (
          <div className="topnav-auth-actions">
            <ThemeToggle theme={theme} setTheme={setTheme} />
          </div>
        )}
      </header>
      <Outlet />
    </div>
  );
}

function CabinetLayout({
  user,
  onLogout,
}: {
  user: User;
  onLogout: () => void;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const fluidMain = location.pathname.includes("/assistant");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  return (
    <div className="cabinet-shell">
      <aside className={`cabinet-nav${menuOpen ? " is-open" : ""}`}>
        <div className="cabinet-nav-bar">
          <div className="brand">Админ-панель</div>
          <button
            type="button"
            className="nav-burger cabinet-burger"
            aria-label={menuOpen ? "Закрыть меню" : "Открыть меню"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={18} aria-hidden /> : <Menu size={18} aria-hidden />}
          </button>
        </div>
        <div className="cabinet-nav-links">
          <NavLink to="/admin-panel" end><LayoutDashboard size={16} /> Аналитика</NavLink>
          <NavLink to="/admin-panel/reports"><FileText size={16} /> Отчёты</NavLink>
          <NavLink to="/admin-panel/heatmap"><BarChart3 size={16} /> Тепловая карта</NavLink>
          <NavLink to="/admin-panel/assistant"><MessageSquare size={16} /> ИИ-помощник</NavLink>
          {user.role === "admin" ? (
            <>
              <NavLink to="/admin-panel/orders"><Package size={16} /> Заказы</NavLink>
              <NavLink to="/admin-panel/products"><ShoppingBag size={16} /> Товары</NavLink>
              <NavLink to="/admin-panel/users"><Users size={16} /> Пользователи</NavLink>
            </>
          ) : null}
          <NavLink to="/admin-panel/profile"><UserRound size={16} /> Профиль</NavLink>
          <NavLink to="/admin-panel/settings"><Settings size={16} /> Настройки</NavLink>
        </div>
        <div className="cabinet-nav-footer">
          <Link to="/" className="cabinet-nav-shop">← В магазин</Link>
          <Button
            type="button"
            className="cabinet-logout"
            onClick={() => {
              onLogout();
              navigate("/auth");
            }}
          >
            <LogOut size={16} aria-hidden />
            Выйти
          </Button>
        </div>
      </aside>
      <main className={fluidMain ? "cabinet-main cabinet-main--fluid" : "cabinet-main"}><Outlet /></main>
    </div>
  );
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function AuthPage({ onAuth }: { onAuth: (u: User) => void }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const mode: "login" | "register" = searchParams.get("mode") === "register" ? "register" : "login";
  const [loginName, setLoginName] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
    confirm?: string;
  }>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  function setMode(next: "login" | "register") {
    setSearchParams(next === "register" ? { mode: "register" } : {}, { replace: true });
  }

  function validate() {
    const next: { email?: string; password?: string; confirm?: string } = {};
    const email = loginName.trim();

    if (!email) next.email = "Введите e-mail";
    else if (!isValidEmail(email)) next.email = "Введите корректный e-mail";

    if (!password) next.password = "Введите пароль";
    else if (password.length < 8) next.password = "Пароль не короче 8 символов";

    if (mode === "register") {
      if (!passwordConfirm) next.confirm = "Подтвердите пароль";
      else if (passwordConfirm !== password) next.confirm = "Пароли не совпадают";
    }

    setFieldErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (!validate()) return;

    setLoading(true);
    try {
      const user = mode === "login"
        ? await apiLogin(loginName.trim(), password)
        : await apiRegister(loginName.trim(), password);
      onAuth(user);
      if (mode === "login") {
        toast.success("Вы вошли в аккаунт", {
          description: user.login,
        });
      } else {
        toast.success("Регистрация прошла успешно", {
          description: "Добро пожаловать в NIT Shop",
        });
      }
      navigate(homeForRole(user.role));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Ошибка";
      setFormError(message);
      toast.error(mode === "login" ? "Не удалось войти" : "Не удалось зарегистрироваться", {
        description: message,
      });
    } finally {
      setLoading(false);
    }
  }

  function switchMode() {
    setMode(mode === "login" ? "register" : "login");
    setFieldErrors({});
    setFormError("");
    setPasswordConfirm("");
    setShowConfirm(false);
  }

  return (
    <main className="auth-main">
      <div className="auth-card">
        <h1>{mode === "login" ? "Вход" : "Регистрация"}</h1>
        <form className="panel auth-form" onSubmit={submit} noValidate>
          <Field label="E-mail" error={fieldErrors.email}>
            <Input
              type="email"
              value={loginName}
              onChange={(e) => {
                setLoginName(e.target.value);
                if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
              }}
              autoComplete="username"
              aria-invalid={Boolean(fieldErrors.email)}
            />
          </Field>

          <Field label="Пароль" error={fieldErrors.password}>
            <div className="password-field">
              <Input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                aria-invalid={Boolean(fieldErrors.password)}
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </Field>

          {mode === "register" ? (
            <Field label="Подтверждение пароля" error={fieldErrors.confirm}>
              <div className="password-field">
                <Input
                  type={showConfirm ? "text" : "password"}
                  value={passwordConfirm}
                  onChange={(e) => {
                    setPasswordConfirm(e.target.value);
                    if (fieldErrors.confirm) setFieldErrors((prev) => ({ ...prev, confirm: undefined }));
                  }}
                  autoComplete="new-password"
                  aria-invalid={Boolean(fieldErrors.confirm)}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowConfirm((s) => !s)}
                  aria-label={showConfirm ? "Скрыть подтверждение пароля" : "Показать подтверждение пароля"}
                >
                  {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </Field>
          ) : null}

          <p className="auth-form-error" aria-live="polite">{formError || null}</p>

          <Button type="submit" variant="primary" className="btn-block" disabled={loading}>
            {loading ? "Загрузка…" : mode === "login" ? "Войти" : "Создать аккаунт"}
          </Button>
        </form>

        <button type="button" className="auth-switch" onClick={switchMode}>
          {mode === "login" ? "Нет аккаунта — регистрация" : "Уже есть аккаунт — войти"}
        </button>
      </div>
    </main>
  );
}

function homeForRole(role: User["role"]) {
  return role === "client" ? "/" : "/admin-panel";
}

function RequireCabinet({ user, children }: { user: User | null; children: React.ReactNode }) {
  if (!user) return <Navigate to="/auth" replace />;
  if (user.role === "client") return <Navigate to="/" replace />;
  return children;
}

function RequireAuth({ user, children }: { user: User | null; children: React.ReactNode }) {
  if (!user) return <Navigate to="/auth" replace />;
  return children;
}

function AppRoutes() {
  const [user, setUser] = useState<User | null>(getStoredUser());
  const [cart, setCart] = useState<CartItem[]>(loadCart);
  const [theme, setTheme] = useState<ThemeMode>(
    () => (localStorage.getItem("efa_theme") as ThemeMode) || "system",
  );
  const sessionId = useMemo(() => getTrackerSessionId(), []);
  const navigate = useNavigate();

  useEffect(() => {
    localStorage.setItem("efa_cart", JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem("efa_theme", theme);
    applyTheme(theme);
  }, [theme]);

  function addToCart(p: { id: number; title: string; price: number; image_url: string }) {
    if (!user) {
      toast.info("Войдите, чтобы добавить товар в корзину");
      navigate("/auth");
      return;
    }
    setCart((prev) => {
      const found = prev.find((x) => x.id === p.id);
      if (found) return prev.map((x) => (x.id === p.id ? { ...x, quantity: x.quantity + 1 } : x));
      return [...prev, { ...p, quantity: 1 }];
    });
    toast.success("Товар добавлен в корзину", {
      description: p.title,
    });
  }

  function handleLogout() {
    clearSession();
    setUser(null);
    setCart([]);
    toast.success("Вы вышли из аккаунта");
  }

  return (
    <>
      <Toaster />
      <Routes>
        <Route
          element={
            <ShopLayout
              user={user}
              cartCount={cart.reduce((s, i) => s + i.quantity, 0)}
              onLogout={handleLogout}
              theme={theme}
              setTheme={setTheme}
            />
          }
        >
          <Route path="/" element={<HomePage />} />
          <Route path="/catalog" element={<CatalogPage onAdd={addToCart} cart={cart} setCart={setCart} />} />
          <Route path="/catalog/:id" element={<ProductPage onAdd={addToCart} cart={cart} setCart={setCart} />} />
          <Route
            path="/cart"
            element={
              <RequireAuth user={user}>
                <CartPage cart={cart} setCart={setCart} />
              </RequireAuth>
            }
          />
          <Route
            path="/checkout"
            element={
              <RequireAuth user={user}>
                <CheckoutPage cart={cart} setCart={setCart} sessionId={sessionId} user={user!} />
              </RequireAuth>
            }
          />
          <Route
            path="/orders"
            element={
              <RequireAuth user={user}>
                {user?.role === "client" ? <OrdersPage /> : <Navigate to="/" replace />}
              </RequireAuth>
            }
          />
          <Route
            path="/profile"
            element={
              <RequireAuth user={user}>
                {user && user.role !== "client" ? (
                  <Navigate to="/admin-panel/profile" replace />
                ) : (
                  <ProfilePage user={user!} onUserUpdate={setUser} />
                )}
              </RequireAuth>
            }
          />
          <Route
            path="/auth"
            element={
              user ? <Navigate to={homeForRole(user.role)} replace /> : <AuthPage onAuth={setUser} />
            }
          />
        </Route>

        <Route
          path="/admin-panel"
          element={
            <RequireCabinet user={user}>
              <CabinetLayout user={user!} onLogout={handleLogout} />
            </RequireCabinet>
          }
        >
          <Route index element={<AnalyticsPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="heatmap" element={<HeatmapPage />} />
          <Route path="heatmap/:sessionId" element={<HeatmapPage />} />
          <Route path="assistant" element={<AssistantPage />} />
          <Route path="orders" element={user?.role === "admin" ? <AdminOrdersPage /> : <Navigate to="/admin-panel" replace />} />
          <Route path="products" element={user?.role === "admin" ? <AdminProductsPage /> : <Navigate to="/admin-panel" replace />} />
          <Route path="users" element={user?.role === "admin" ? <UsersPage /> : <Navigate to="/admin-panel" replace />} />
          <Route
            path="profile"
            element={<ProfilePage user={user!} onUserUpdate={setUser} />}
          />
          <Route path="settings" element={<SettingsPage theme={theme} setTheme={setTheme} />} />
        </Route>

        <Route path="*" element={<EmptyState title="Страница не найдена" />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

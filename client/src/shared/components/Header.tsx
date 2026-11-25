import { useState } from "react";
import {
  BarChart2,
  ClipboardList,
  Home,
  LogOut,
  Menu,
  Package,
  Settings,
  ShoppingCart,
  Store,
  Users,
  X,
  MessageCircle,
} from "lucide-react";
import { Link, NavLink } from "react-router-dom";

interface HeaderProps {
  user: { email: string; role: string } | null;
  cartCount: number;
  onNavigate: (view: string) => void;
  onLogout: () => void;
}

const navClassName = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
    isActive
      ? "bg-sky-50 text-sky-700 font-semibold"
      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
  }`;

const roleLabels: Record<string, string> = {
  client: "Покупатель",
  analyst: "Аналитик",
  admin: "Администратор",
};

export const Header = ({
  user,
  cartCount,
  onNavigate,
  onLogout,
}: HeaderProps) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const links = (
    <>
      <NavLink to="/" className={navClassName} onClick={() => setMenuOpen(false)}>
        <Home size={17} /> Главная
      </NavLink>
      <NavLink to="/catalog" className={navClassName} onClick={() => setMenuOpen(false)}>
        <Store size={17} /> Каталог
      </NavLink>
      {user && user.role !== "admin" && (
        <>
          <NavLink to="/cart" className={navClassName} onClick={() => setMenuOpen(false)}>
            <ShoppingCart size={17} /> Корзина{cartCount > 0 && ` (${cartCount})`}
          </NavLink>
          {user.role === "client" && (
            <NavLink to="/orders" className={navClassName} onClick={() => setMenuOpen(false)}>
              <ClipboardList size={17} /> Мои заказы
            </NavLink>
          )}
        </>
      )}
      {(user?.role === "admin" || user?.role === "analyst") && (
        <NavLink to="/analytics" className={navClassName} onClick={() => setMenuOpen(false)}>
          <BarChart2 size={17} /> Аналитика
        </NavLink>
      )}
      {user?.role === "admin" && (
        <>
          <NavLink to="/admin/assistant" className={navClassName} onClick={() => setMenuOpen(false)}>
            <MessageCircle size={17} /> Чат с ИИ
          </NavLink>
          <NavLink to="/admin/products" className={navClassName} onClick={() => setMenuOpen(false)}>
            <Package size={17} /> Товары
          </NavLink>
          <NavLink to="/admin/orders" className={navClassName} onClick={() => setMenuOpen(false)}>
            <ClipboardList size={17} /> Заказы
          </NavLink>
          <NavLink to="/users" className={navClassName} onClick={() => setMenuOpen(false)}>
            <Users size={17} /> Пользователи
          </NavLink>
        </>
      )}
      {user && (
        <NavLink to="/settings" className={navClassName} onClick={() => setMenuOpen(false)}>
          <Settings size={17} /> Настройки
        </NavLink>
      )}
    </>
  );

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-200 bg-white/95 px-3 py-3 shadow-sm backdrop-blur sm:px-5 lg:px-8">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3">
        <Link to="/" className="group flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-600 text-white shadow-md shadow-sky-600/20">
            <Store size={21} />
          </div>
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-display text-sm font-bold tracking-tight text-slate-900 sm:text-base">
              Northstar Market
            </span>
            <span className="hidden text-xs font-medium text-slate-500 sm:block">
              Техника для жизни
            </span>
          </div>
        </Link>

        <nav aria-label="Основная навигация" className="hidden items-center gap-1 xl:flex">
          {links}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {user ? (
            <>
              <div className="hidden max-w-44 flex-col text-right sm:flex">
                <span className="truncate text-xs font-semibold text-slate-800">{user.email}</span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-600">
                  {roleLabels[user.role] ?? user.role}
                </span>
              </div>
              <button
                onClick={onLogout}
                aria-label="Выйти"
                title="Выйти"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-red-50 hover:text-red-600"
              >
                <LogOut size={16} />
              </button>
            </>
          ) : (
            <button
              className="rounded-xl bg-sky-600 px-3 py-2 text-xs font-semibold text-white shadow-md transition hover:bg-sky-700 sm:px-5 sm:py-2.5 sm:text-sm"
              onClick={() => onNavigate("auth")}
            >
              Войти
            </button>
          )}
          <button
            type="button"
            aria-label={menuOpen ? "Закрыть меню" : "Открыть меню"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-700 xl:hidden"
          >
            {menuOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
      </div>
      {menuOpen && (
        <nav
          aria-label="Мобильная навигация"
          className="mx-auto mt-3 grid max-h-[70vh] w-full max-w-7xl grid-cols-1 gap-1 overflow-y-auto border-t border-slate-100 pt-3 sm:grid-cols-2 xl:hidden"
        >
          {links}
        </nav>
      )}
    </header>
  );
};

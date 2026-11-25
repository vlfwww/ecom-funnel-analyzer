import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  ChevronDown,
  MapPin,
  Package,
  PackageCheck,
  Phone,
  ShoppingBag,
  Truck,
  XCircle,
} from "lucide-react";
import { apiFetch } from "../../shared/api";
import { formatMoney } from "../../shared/format";
import { Button, EmptyState, Select, Skeleton, StatusBadge } from "../../shared/ui";

type OrderItem = {
  product_id?: number;
  title: string;
  quantity: number;
  unit_price: number;
  image_url?: string;
};

type Order = {
  id: number;
  total: number;
  status: string;
  created_at: string;
  customer_name?: string;
  phone?: string;
  address?: string;
  items: OrderItem[];
};

const STATUS_LABEL: Record<string, string> = {
  new: "Новый",
  confirmed: "Подтверждён",
  shipped: "Отправлен",
  delivered: "Доставлен",
  cancelled: "Отменён",
};

const FLOW = [
  { id: "new", label: "Принят", icon: Package },
  { id: "confirmed", label: "Собран", icon: PackageCheck },
  { id: "shipped", label: "В пути", icon: Truck },
  { id: "delivered", label: "Доставлен", icon: Check },
] as const;

function statusTone(status: string): "ok" | "warn" | "danger" | "info" | "muted" {
  if (status === "delivered") return "ok";
  if (status === "shipped" || status === "confirmed") return "info";
  if (status === "cancelled") return "danger";
  if (status === "new") return "warn";
  return "muted";
}

function flowIndex(status: string) {
  if (status === "cancelled") return -1;
  const i = FLOW.findIndex((s) => s.id === status);
  return i >= 0 ? i : 0;
}

function pluralOrders(n: number) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return "заказ";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "заказа";
  return "заказов";
}

function pluralItems(n: number) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return "товар";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "товара";
  return "товаров";
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const FILTERS = [
  { value: "", label: "Все" },
  ...Object.entries(STATUS_LABEL).map(([value, label]) => ({ value, label })),
];

const SORT_OPTIONS = [
  { value: "desc", label: "Сначала новые" },
  { value: "asc", label: "Сначала старые" },
];

export function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("desc");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ sort });
        if (status) params.set("status", status);
        const res = await apiFetch(`/api/orders/my?${params}`);
        if (!res.ok) throw new Error("Не удалось загрузить заказы");
        const data = await res.json();
        if (!cancelled) setOrders(data.orders);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Ошибка");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [status, sort]);

  const stats = useMemo(() => {
    const totalSpent = orders.reduce((s, o) => s + Number(o.total), 0);
    const active = orders.filter((o) => !["delivered", "cancelled"].includes(o.status)).length;
    const delivered = orders.filter((o) => o.status === "delivered").length;
    return { totalSpent, active, delivered, count: orders.length };
  }, [orders]);

  return (
    <div className="shop-main orders-page">
      <header className="orders-header">
        <div>
          <h1>Мои заказы</h1>
          <p className="muted orders-lead">
            {loading
              ? "Загружаем историю…"
              : orders.length
                ? `${stats.count} ${pluralOrders(stats.count)} в выборке`
                : "Здесь появится история ваших покупок"}
          </p>
        </div>
        {!loading && orders.length ? (
          <div className="orders-stats" aria-label="Сводка по заказам">
            <div className="orders-stat">
              <span className="muted">Сумма</span>
              <strong className="tabular">{formatMoney(stats.totalSpent)}</strong>
            </div>
            <div className="orders-stat">
              <span className="muted">В работе</span>
              <strong className="tabular">{stats.active}</strong>
            </div>
            <div className="orders-stat">
              <span className="muted">Доставлено</span>
              <strong className="tabular">{stats.delivered}</strong>
            </div>
          </div>
        ) : null}
      </header>

      <div className="orders-toolbar">
        <div className="orders-filters" role="tablist" aria-label="Фильтр по статусу">
          {FILTERS.map((f) => (
            <button
              key={f.value || "all"}
              type="button"
              role="tab"
              aria-selected={status === f.value}
              className={`orders-chip${status === f.value ? " is-active" : ""}`}
              onClick={() => setStatus(f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="orders-sort">
          <Select
            value={sort}
            onChange={setSort}
            options={SORT_OPTIONS}
            aria-label="Сортировка"
          />
        </div>
      </div>

      {loading ? (
        <div className="orders-list" aria-busy="true" aria-label="Загрузка заказов">
          {[0, 1, 2].map((i) => (
            <div key={i} className="orders-card is-skeleton">
              <Skeleton height={22} />
              <Skeleton height={56} />
              <Skeleton height={14} />
            </div>
          ))}
        </div>
      ) : error ? (
        <EmptyState title="Не удалось загрузить" text={error} />
      ) : !orders.length ? (
        <div className="orders-empty">
          <div className="orders-empty-icon" aria-hidden>
            <ShoppingBag size={28} />
          </div>
          <EmptyState
            title={status ? "Нет заказов с таким статусом" : "Заказов пока нет"}
            text={
              status
                ? "Сбросьте фильтр или посмотрите другие статусы"
                : "Загляните в каталог — и ваш первый заказ появится здесь"
            }
          />
          <div className="orders-empty-actions">
            {status ? (
              <Button type="button" onClick={() => setStatus("")}>
                Сбросить фильтр
              </Button>
            ) : null}
            <Link to="/catalog">
              <Button type="button" variant="primary">
                В каталог
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <div className="orders-list">
          {orders.map((order, idx) => (
            <OrderCard
              key={order.id}
              order={order}
              open={open === order.id}
              style={{ animationDelay: `${Math.min(idx, 8) * 40}ms` }}
              onToggle={() => setOpen(open === order.id ? null : order.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function OrderCard({
  order,
  open,
  onToggle,
  style,
}: {
  order: Order;
  open: boolean;
  onToggle: () => void;
  style?: CSSProperties;
}) {
  const items = order.items || [];
  const itemsCount = items.reduce((s, it) => s + Number(it.quantity), 0);
  const preview = items.slice(0, 4);
  const extra = Math.max(0, items.length - preview.length);
  const step = flowIndex(order.status);
  const cancelled = order.status === "cancelled";

  return (
    <article
      className={`orders-card${open ? " is-open" : ""}${cancelled ? " is-cancelled" : ""}`}
      style={style}
    >
      <button type="button" className="orders-card-head" onClick={onToggle} aria-expanded={open}>
        <div className="orders-card-meta">
          <div className="orders-card-id-row">
            <span className="orders-card-id tabular">#{order.id}</span>
            <StatusBadge status={statusTone(order.status)} label={STATUS_LABEL[order.status] || order.status} />
          </div>
          <time className="muted" dateTime={order.created_at}>
            {formatDate(order.created_at)}
          </time>
        </div>

        <div className="orders-thumbs" aria-hidden>
          {preview.map((it, i) => (
            <span key={`${order.id}-${i}`} className="orders-thumb">
              {it.image_url ? (
                <img src={it.image_url} alt="" width={40} height={40} />
              ) : (
                <Package size={16} />
              )}
            </span>
          ))}
          {extra > 0 ? <span className="orders-thumb orders-thumb-more">+{extra}</span> : null}
        </div>

        <div className="orders-card-sum">
          <strong className="tabular">{formatMoney(order.total)}</strong>
          <span className="muted">
            {itemsCount} {pluralItems(itemsCount)}
          </span>
        </div>

        <span className="orders-card-chevron" aria-hidden>
          <ChevronDown size={18} />
        </span>
      </button>

      <div className="orders-progress" aria-label="Прогресс заказа">
        {cancelled ? (
          <div className="orders-cancelled-banner">
            <XCircle size={16} aria-hidden />
            <span>Заказ отменён</span>
          </div>
        ) : (
          FLOW.map((s, i) => {
            const Icon = s.icon;
            const done = i <= step;
            const current = i === step;
            return (
              <div
                key={s.id}
                className={`orders-step${done ? " is-done" : ""}${current ? " is-current" : ""}`}
              >
                {i > 0 ? <span className={`orders-step-line${i <= step ? " is-hot" : ""}`} /> : null}
                <span className="orders-step-icon">
                  <Icon size={14} strokeWidth={2.25} />
                </span>
                <span className="orders-step-label">{s.label}</span>
              </div>
            );
          })
        )}
      </div>

      {open ? (
        <div className="orders-detail">
          <ul className="orders-items">
            {items.map((it, i) => {
              const line = Number(it.unit_price) * Number(it.quantity);
              return (
                <li key={`${order.id}-item-${i}`} className="orders-item">
                  <div className="orders-item-media">
                    {it.image_url ? (
                      <img src={it.image_url} alt="" width={52} height={52} />
                    ) : (
                      <Package size={18} />
                    )}
                  </div>
                  <div className="orders-item-body">
                    {it.product_id ? (
                      <Link to={`/catalog/${it.product_id}`} className="orders-item-title">
                        {it.title}
                      </Link>
                    ) : (
                      <span className="orders-item-title">{it.title}</span>
                    )}
                    <span className="muted">
                      {it.quantity} × {formatMoney(it.unit_price)}
                    </span>
                  </div>
                  <div className="orders-item-sum tabular">{formatMoney(line)}</div>
                </li>
              );
            })}
          </ul>

          {(order.address || order.phone || order.customer_name) && (
            <div className="orders-delivery">
              {order.customer_name ? (
                <div className="orders-delivery-row">
                  <Package size={15} aria-hidden />
                  <span>{order.customer_name}</span>
                </div>
              ) : null}
              {order.phone ? (
                <div className="orders-delivery-row">
                  <Phone size={15} aria-hidden />
                  <span>{order.phone}</span>
                </div>
              ) : null}
              {order.address ? (
                <div className="orders-delivery-row">
                  <MapPin size={15} aria-hidden />
                  <span>{order.address}</span>
                </div>
              ) : null}
            </div>
          )}

          <div className="orders-detail-foot">
            <span className="muted">Итого</span>
            <strong className="tabular">{formatMoney(order.total)}</strong>
          </div>
        </div>
      ) : null}
    </article>
  );
}

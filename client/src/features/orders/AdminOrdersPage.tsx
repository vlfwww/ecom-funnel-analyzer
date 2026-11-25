import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { toast } from "sonner";
import {
  Check,
  MapPin,
  Package,
  PackageCheck,
  Phone,
  Search,
  Truck,
  UserRound,
  XCircle,
} from "lucide-react";
import { apiFetch } from "../../shared/api";
import { formatMoney } from "../../shared/format";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  Select,
  SidePanel,
  Skeleton,
  StatusBadge,
} from "../../shared/ui";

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
  user_login?: string;
  phone?: string;
  address?: string;
  items?: OrderItem[];
};

type OrderDetail = {
  order: Order;
  history: Array<{
    id: number;
    status: string;
    changed_at: string;
    changed_by_login?: string;
  }>;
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
  { id: "new", label: "Новый", icon: Package },
  { id: "confirmed", label: "Собран", icon: PackageCheck },
  { id: "shipped", label: "В пути", icon: Truck },
  { id: "delivered", label: "Доставлен", icon: Check },
] as const;

const NEXT_STATUSES: Record<string, string[]> = {
  new: ["confirmed", "cancelled"],
  confirmed: ["shipped", "cancelled"],
  shipped: ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
};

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
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const FILTERS = [
  { value: "", label: "Все" },
  ...Object.entries(STATUS_LABEL).map(([value, label]) => ({ value, label })),
];

export function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [sales, setSales] = useState(0);
  const [q, setQ] = useState("");
  const [qDraft, setQDraft] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<number | null>(null);
  const [detail, setDetail] = useState<OrderDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [confirmStatus, setConfirmStatus] = useState<string | null>(null);
  const [nextStatus, setNextStatus] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setQ(qDraft.trim()), 220);
    return () => clearTimeout(t);
  }, [qDraft]);

  async function load() {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    const res = await apiFetch(`/api/orders?${params}`);
    if (res.ok) {
      const data = await res.json();
      setOrders(data.orders);
      setSales(data.sales_total);
    }
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, [q, status]);

  const stats = useMemo(() => {
    const neu = orders.filter((o) => o.status === "new").length;
    const active = orders.filter((o) => !["delivered", "cancelled"].includes(o.status)).length;
    const cancelled = orders.filter((o) => o.status === "cancelled").length;
    return { neu, active, cancelled, count: orders.length };
  }, [orders]);

  async function open(id: number) {
    setSelected(id);
    setDetail(null);
    setNextStatus("");
    setDetailLoading(true);
    const res = await apiFetch(`/api/orders/${id}`);
    if (res.ok) setDetail(await res.json());
    setDetailLoading(false);
  }

  async function applyStatus() {
    if (!selected || !confirmStatus) return;
    const res = await apiFetch(`/api/orders/${selected}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status: confirmStatus }),
    });
    if (!res.ok) {
      toast.error("Не удалось сменить статус заказа");
      return;
    }
    toast.success("Статус заказа обновлён", {
      description: `Заказ #${selected} → ${STATUS_LABEL[confirmStatus] || confirmStatus}`,
    });
    setConfirmStatus(null);
    setNextStatus("");
    await open(selected);
    await load();
  }

  const allowedNext = detail
    ? NEXT_STATUSES[String(detail.order.status)] || []
    : [];

  return (
    <div className="adm-page">
      <header className="adm-header">
        <div>
          <h1>Заказы</h1>
          <p className="muted adm-lead">
            {loading
              ? "Загружаем заказы…"
              : `${stats.count} ${pluralOrders(stats.count)} в выборке`}
          </p>
        </div>
        {!loading ? (
          <div className="adm-kpis" aria-label="Сводка по заказам">
            <div className="adm-kpi">
              <span className="muted">Продажи</span>
              <strong className="tabular">{formatMoney(sales)}</strong>
            </div>
            <div className="adm-kpi adm-kpi-warn">
              <span className="muted">Новые</span>
              <strong className="tabular">{stats.neu}</strong>
            </div>
            <div className="adm-kpi adm-kpi-info">
              <span className="muted">В работе</span>
              <strong className="tabular">{stats.active}</strong>
            </div>
            <div className="adm-kpi">
              <span className="muted">Отменены</span>
              <strong className="tabular">{stats.cancelled}</strong>
            </div>
          </div>
        ) : null}
      </header>

      <div className="adm-toolbar">
        <div className="adm-search">
          <Search size={16} aria-hidden />
          <input
            value={qDraft}
            onChange={(e) => setQDraft(e.target.value)}
            placeholder="Поиск по имени или № заказа"
            aria-label="Поиск заказов"
          />
        </div>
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
      </div>

      {loading ? (
        <div className="adm-orders-list" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="adm-order-card is-skeleton">
              <Skeleton height={20} />
              <Skeleton height={48} />
              <Skeleton height={14} />
            </div>
          ))}
        </div>
      ) : !orders.length ? (
        <div className="orders-empty">
          <div className="orders-empty-icon" aria-hidden>
            <Package size={28} />
          </div>
          <EmptyState
            title={q || status ? "Ничего не найдено" : "Заказов пока нет"}
            text={
              q || status
                ? "Измените поиск или сбросьте фильтр"
                : "Когда клиенты оформят покупки, они появятся здесь"
            }
          />
          {q || status ? (
            <div className="orders-empty-actions">
              <Button
                type="button"
                onClick={() => {
                  setQDraft("");
                  setQ("");
                  setStatus("");
                }}
              >
                Сбросить
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="adm-orders-list">
          {orders.map((order, idx) => (
            <AdminOrderRow
              key={order.id}
              order={order}
              active={selected === order.id}
              style={{ animationDelay: `${Math.min(idx, 10) * 35}ms` }}
              onOpen={() => open(order.id)}
            />
          ))}
        </div>
      )}

      {selected ? (
        <SidePanel
          title={`Заказ #${selected}`}
          onClose={() => {
            setSelected(null);
            setDetail(null);
            setNextStatus("");
          }}
        >
          {detailLoading || !detail ? (
            <div className="adm-panel-skel">
              <Skeleton height={28} />
              <Skeleton height={72} />
              <Skeleton height={120} />
              <Skeleton height={80} />
            </div>
          ) : (
            <AdminOrderDetail
              detail={detail}
              nextStatus={nextStatus}
              allowedNext={allowedNext}
              onNextStatus={setNextStatus}
              onConfirm={() => nextStatus && setConfirmStatus(nextStatus)}
            />
          )}
        </SidePanel>
      ) : null}

      {confirmStatus ? (
        <ConfirmDialog
          title="Сменить статус?"
          text={`Заказ #${selected} → ${STATUS_LABEL[confirmStatus] || confirmStatus}`}
          onCancel={() => setConfirmStatus(null)}
          onConfirm={applyStatus}
        />
      ) : null}
    </div>
  );
}

function AdminOrderRow({
  order,
  active,
  onOpen,
  style,
}: {
  order: Order;
  active: boolean;
  onOpen: () => void;
  style?: CSSProperties;
}) {
  const items = order.items || [];
  const itemsCount = items.reduce((s, it) => s + Number(it.quantity), 0);
  const preview = items.slice(0, 4);
  const extra = Math.max(0, items.length - preview.length);
  const step = flowIndex(order.status);
  const cancelled = order.status === "cancelled";
  const customer = order.customer_name || order.user_login || "Без имени";

  return (
    <article
      className={`adm-order-card${active ? " is-active" : ""}${cancelled ? " is-cancelled" : ""}`}
      style={style}
    >
      <button type="button" className="adm-order-head" onClick={onOpen}>
        <div className="adm-order-meta">
          <div className="orders-card-id-row">
            <span className="orders-card-id tabular">#{order.id}</span>
            <StatusBadge
              status={statusTone(order.status)}
              label={STATUS_LABEL[order.status] || order.status}
            />
          </div>
          <div className="adm-order-customer">
            <UserRound size={14} aria-hidden />
            <span>{customer}</span>
          </div>
          <time className="muted" dateTime={order.created_at}>
            {formatDate(order.created_at)}
          </time>
        </div>

        <div className="orders-thumbs" aria-hidden>
          {preview.length ? (
            <>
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
            </>
          ) : (
            <span className="orders-thumb">
              <Package size={16} />
            </span>
          )}
        </div>

        <div className="orders-card-sum">
          <strong className="tabular">{formatMoney(order.total)}</strong>
          <span className="muted">
            {itemsCount} {pluralItems(itemsCount)}
          </span>
        </div>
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
    </article>
  );
}

function AdminOrderDetail({
  detail,
  nextStatus,
  allowedNext,
  onNextStatus,
  onConfirm,
}: {
  detail: OrderDetail;
  nextStatus: string;
  allowedNext: string[];
  onNextStatus: (v: string) => void;
  onConfirm: () => void;
}) {
  const { order, items, history } = detail;
  const step = flowIndex(String(order.status));
  const cancelled = order.status === "cancelled";

  return (
    <div className="adm-order-detail">
      <div className="adm-order-detail-top">
        <div>
          <StatusBadge
            status={statusTone(String(order.status))}
            label={STATUS_LABEL[String(order.status)] || String(order.status)}
          />
          <p className="muted" style={{ margin: "8px 0 0" }}>
            {formatDate(String(order.created_at))}
          </p>
        </div>
        <strong className="adm-order-detail-total tabular">{formatMoney(Number(order.total))}</strong>
      </div>

      <div className="orders-progress adm-panel-progress" aria-label="Прогресс заказа">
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

      <h3>Позиции</h3>
      <ul className="orders-items">
        {items.map((it, i) => {
          const line = Number(it.unit_price) * Number(it.quantity);
          return (
            <li key={i} className="orders-item">
              <div className="orders-item-media">
                {it.image_url ? (
                  <img src={String(it.image_url)} alt="" width={52} height={52} />
                ) : (
                  <Package size={18} />
                )}
              </div>
              <div className="orders-item-body">
                <span className="orders-item-title">{String(it.title)}</span>
                <span className="muted">
                  {it.quantity} × {formatMoney(Number(it.unit_price))}
                </span>
              </div>
              <div className="orders-item-sum tabular">{formatMoney(line)}</div>
            </li>
          );
        })}
      </ul>

      {(order.customer_name || order.phone || order.address || order.user_login) && (
        <div className="orders-delivery">
          {order.customer_name || order.user_login ? (
            <div className="orders-delivery-row">
              <UserRound size={15} aria-hidden />
              <span>{order.customer_name || order.user_login}</span>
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

      <h3>История</h3>
      <ol className="adm-timeline">
        {history.map((h) => (
          <li key={h.id}>
            <span className="adm-timeline-dot" aria-hidden />
            <div>
              <strong>{STATUS_LABEL[h.status] || h.status}</strong>
              <p className="muted">
                {formatDate(h.changed_at)}
                {h.changed_by_login ? ` · ${h.changed_by_login}` : ""}
              </p>
            </div>
          </li>
        ))}
      </ol>

      {allowedNext.length ? (
        <div className="adm-status-actions">
          <Field label="Новый статус">
            <Select
              value={nextStatus}
              onChange={onNextStatus}
              placeholder="Выберите статус"
              options={allowedNext.map((s) => ({
                value: s,
                label: STATUS_LABEL[s] || s,
              }))}
              aria-label="Новый статус"
            />
          </Field>
          <Button
            type="button"
            variant="primary"
            disabled={!nextStatus}
            onClick={onConfirm}
          >
            Обновить статус
          </Button>
        </div>
      ) : (
        <p className="muted adm-status-done">Дальнейшие переходы недоступны</p>
      )}
    </div>
  );
}

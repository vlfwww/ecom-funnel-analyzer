import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  CreditCard,
  MapPin,
  Package,
  ShieldCheck,
  Truck,
  Store,
} from "lucide-react";
import { toast } from "sonner";
import type { CartItem } from "../../App";
import { apiFetch, type User } from "../../shared/api";
import { formatByPhone, formatMoney, isByPhoneComplete } from "../../shared/format";
import { Button, EmptyState, Field, Input } from "../../shared/ui";

const FLOW_STEPS = [
  { id: 1, label: "Доставка", icon: Truck },
  { id: 2, label: "Оплата", icon: CreditCard },
  { id: 3, label: "Подтверждение", icon: Package },
] as const;

type DeliveryMethod = "courier" | "pickup";

function formatCard(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ").trim();
}

function maskCard(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.length < 4) return "•••• •••• •••• ••••";
  const last = digits.slice(-4);
  return `•••• •••• •••• ${last}`;
}

function pluralItems(n: number) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return "товар";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "товара";
  return "товаров";
}

export function CheckoutPage({
  cart,
  setCart,
  sessionId,
  user,
}: {
  cart: CartItem[];
  setCart: React.Dispatch<React.SetStateAction<CartItem[]>>;
  sessionId: string;
  user: User;
}) {
  const [step, setStep] = useState(1);
  const [name, setName] = useState(user.login || "");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [delivery, setDelivery] = useState<DeliveryMethod>("courier");
  const [card, setCard] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvc, setCvc] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [orderId, setOrderId] = useState<number | null>(null);
  const [animKey, setAnimKey] = useState(0);

  useEffect(() => {
    window.EfaTracker?.setFunnelStep?.(step + 1);
  }, [step]);

  const total = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  const itemsCount = cart.reduce((s, i) => s + i.quantity, 0);
  const cardDigits = card.replace(/\s/g, "");
  const canPay = cardDigits.length >= 12 && expiry.replace(/\D/g, "").length >= 4 && cvc.length >= 3;
  const canShip = Boolean(
    name.trim() && isByPhoneComplete(phone) && (delivery === "pickup" || address.trim()),
  );

  function goStep(next: number) {
    setError("");
    setStep(next);
    setAnimKey((k) => k + 1);
  }

  if (!cart.length && !orderId) {
    return (
      <div className="shop-main">
        <div className="checkout-empty">
          <EmptyState title="Нечего оформлять" text="Сначала добавьте товары в корзину" />
          <div className="checkout-empty-actions">
            <Link to="/catalog">
              <Button type="button" variant="primary">В каталог</Button>
            </Link>
            <Link to="/cart">
              <Button type="button">К корзине</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (orderId) {
    return (
      <div className="shop-main">
        <div className="checkout-success">
          <div className="checkout-success-mark" aria-hidden>
            <Check size={36} strokeWidth={2.5} />
          </div>
          <h1>Заказ оформлен</h1>
          <p className="muted checkout-success-lead">
            Спасибо, {name || user.login}. Мы уже передали заказ в обработку.
          </p>
          <div className="checkout-success-card panel">
            <div className="checkout-success-row">
              <span className="muted">Номер заказа</span>
              <strong className="tabular checkout-order-id">#{orderId}</strong>
            </div>
            <div className="checkout-success-row">
              <span className="muted">Доставка</span>
              <span>{delivery === "courier" ? "Курьером" : "Самовывоз"}</span>
            </div>
            <div className="checkout-success-row">
              <span className="muted">Статус</span>
              <span className="badge badge-ok">Принят</span>
            </div>
          </div>
          <div className="checkout-success-actions">
            <Link to="/orders">
              <Button type="button" variant="primary">Мои заказы</Button>
            </Link>
            <Link to="/catalog">
              <Button type="button">Продолжить покупки</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  async function submit() {
    setLoading(true);
    setError("");
    try {
      const deliveryNote =
        delivery === "pickup"
          ? "Самовывоз"
          : `Курьер: ${address.trim()}`;
      const res = await apiFetch("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          sessionId,
          customer_name: name.trim(),
          phone: phone.trim(),
          address: deliveryNote,
          items: cart.map((c) => ({ product_id: c.id, quantity: c.quantity })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409) {
        const message = `Нехватка остатка: ${data.title || data.product_id}`;
        setError(message);
        toast.error("Не удалось оформить заказ", { description: message });
        return;
      }
      if (!res.ok) {
        setError("Не удалось оформить заказ");
        toast.error("Не удалось оформить заказ");
        return;
      }
      setOrderId(data.order.id);
      setCart([]);
      setStep(3);
      window.EfaTracker?.setFunnelStep?.(4);
      toast.success("Заказ оформлен", {
        description: `Номер заказа #${data.order.id}`,
      });
    } catch {
      setError("Сеть недоступна");
      toast.error("Сеть недоступна");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="shop-main checkout-page">
      <div className="checkout-header">
        <Link to="/cart" className="product-back">
          <ArrowLeft size={16} aria-hidden />
          Назад в корзину
        </Link>
        <h1>Оформление заказа</h1>
        <p className="muted checkout-subtitle">
          {itemsCount} {pluralItems(itemsCount)} · {formatMoney(total)}
        </p>
      </div>

      <nav className="checkout-stepper" aria-label="Шаги оформления">
        {FLOW_STEPS.map((s, i) => {
          const Icon = s.icon;
          const done = step > s.id;
          const active = step === s.id;
          return (
            <div key={s.id} className="checkout-step-wrap">
              {i > 0 ? (
                <div
                  className={`checkout-step-line${done || active ? " is-hot" : ""}`}
                  aria-hidden
                />
              ) : null}
              <div
                className={`checkout-step${active ? " is-active" : ""}${done ? " is-done" : ""}`}
                aria-current={active ? "step" : undefined}
              >
                <span className="checkout-step-icon">
                  {done ? <Check size={16} strokeWidth={2.5} /> : <Icon size={16} />}
                </span>
                <span className="checkout-step-label">{s.label}</span>
              </div>
            </div>
          );
        })}
      </nav>

      <div className="checkout-layout">
        <div className="checkout-main" key={animKey}>
          {step === 1 && (
            <section className="panel checkout-panel">
              <div className="checkout-panel-head">
                <h2>Контакты и доставка</h2>
                <p className="muted">Куда и кому привезти заказ</p>
              </div>

              <div className="checkout-method-grid" role="radiogroup" aria-label="Способ доставки">
                <button
                  type="button"
                  role="radio"
                  aria-checked={delivery === "courier"}
                  className={`checkout-method${delivery === "courier" ? " is-selected" : ""}`}
                  onClick={() => setDelivery("courier")}
                >
                  <Truck size={20} aria-hidden />
                  <span className="checkout-method-title">Курьер</span>
                  <span className="muted">По адресу в городе</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={delivery === "pickup"}
                  className={`checkout-method${delivery === "pickup" ? " is-selected" : ""}`}
                  onClick={() => setDelivery("pickup")}
                >
                  <Store size={20} aria-hidden />
                  <span className="checkout-method-title">Самовывоз</span>
                  <span className="muted">Из пункта выдачи</span>
                </button>
              </div>

              <div className="checkout-fields">
                <Field label="Имя">
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    required
                  />
                </Field>
                <Field label="Телефон">
                  <Input
                    value={phone}
                    onChange={(e) => setPhone(formatByPhone(e.target.value))}
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="+375 (29) 123-45-67"
                    required
                  />
                </Field>
                {delivery === "courier" ? (
                  <Field label="Адрес доставки">
                    <Input
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      autoComplete="street-address"
                      placeholder="Улица, дом, квартира"
                      required
                    />
                  </Field>
                ) : (
                  <div className="checkout-pickup-note">
                    <MapPin size={16} aria-hidden />
                    <p className="muted" style={{ margin: 0 }}>
                      Заберите заказ в пункте выдачи по адресу ул. Примерная, 10. Сообщим, когда будет готов.
                    </p>
                  </div>
                )}
              </div>

              <div className="checkout-actions">
                <Button
                  type="button"
                  variant="primary"
                  disabled={!canShip}
                  onClick={() => goStep(2)}
                >
                  К оплате
                </Button>
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="panel checkout-panel">
              <div className="checkout-panel-head">
                <h2>Оплата</h2>
                <p className="muted">Демо-карта: номер не уходит в телеметрию</p>
              </div>

              <div className="checkout-card-visual" aria-hidden>
                <div className="checkout-card-chip" />
                <div className="checkout-card-brand">
                  <ShieldCheck size={18} />
                  <span>Secure Demo</span>
                </div>
                <div className="checkout-card-number tabular">
                  {cardDigits.length ? formatCard(card) : "•••• •••• •••• ••••"}
                </div>
                <div className="checkout-card-footer">
                  <div>
                    <span className="checkout-card-meta">Держатель</span>
                    <strong>{(name.trim() || "YOUR NAME").toUpperCase()}</strong>
                  </div>
                  <div>
                    <span className="checkout-card-meta">Срок</span>
                    <strong className="tabular">{expiry || "MM/YY"}</strong>
                  </div>
                </div>
              </div>

              <div className="checkout-fields">
                <Field label="Номер карты">
                  <Input
                    value={card}
                    onChange={(e) => setCard(formatCard(e.target.value))}
                    placeholder="4111 1111 1111 1111"
                    inputMode="numeric"
                    autoComplete="off"
                    data-efa-mask="card"
                  />
                </Field>
                <div className="checkout-card-row">
                  <Field label="Срок">
                    <Input
                      value={expiry}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/\D/g, "").slice(0, 4);
                        setExpiry(raw.length > 2 ? `${raw.slice(0, 2)}/${raw.slice(2)}` : raw);
                      }}
                      placeholder="MM/YY"
                      inputMode="numeric"
                      autoComplete="off"
                    />
                  </Field>
                  <Field label="CVC">
                    <Input
                      value={cvc}
                      onChange={(e) => setCvc(e.target.value.replace(/\D/g, "").slice(0, 4))}
                      placeholder="•••"
                      inputMode="numeric"
                      autoComplete="off"
                      type="password"
                    />
                  </Field>
                </div>
              </div>

              <div className="checkout-actions">
                <Button type="button" onClick={() => goStep(1)}>Назад</Button>
                <Button
                  type="button"
                  variant="primary"
                  disabled={!canPay}
                  onClick={() => goStep(3)}
                >
                  К подтверждению
                </Button>
              </div>
            </section>
          )}

          {step === 3 && (
            <section className="panel checkout-panel">
              <div className="checkout-panel-head">
                <h2>Подтверждение</h2>
                <p className="muted">Проверьте данные перед отправкой</p>
              </div>

              <div className="checkout-review">
                <div className="checkout-review-block">
                  <div className="checkout-review-title">
                    <Truck size={16} aria-hidden />
                    Доставка
                    <button type="button" className="checkout-edit" onClick={() => goStep(1)}>
                      Изменить
                    </button>
                  </div>
                  <p><strong>{name}</strong> · {phone}</p>
                  <p className="muted" style={{ marginBottom: 0 }}>
                    {delivery === "courier" ? address : "Самовывоз · ул. Примерная, 10"}
                  </p>
                </div>
                <div className="checkout-review-block">
                  <div className="checkout-review-title">
                    <CreditCard size={16} aria-hidden />
                    Оплата
                    <button type="button" className="checkout-edit" onClick={() => goStep(2)}>
                      Изменить
                    </button>
                  </div>
                  <p className="tabular" style={{ marginBottom: 0 }}>{maskCard(card)}</p>
                </div>
              </div>

              <ul className="checkout-confirm-list">
                {cart.map((c) => (
                  <li key={c.id} className="checkout-confirm-item">
                    <img src={c.image_url} alt="" width={48} height={48} className="checkout-confirm-thumb" />
                    <div className="checkout-confirm-meta">
                      <span className="checkout-confirm-title">{c.title}</span>
                      <span className="muted tabular">× {c.quantity}</span>
                    </div>
                    <strong className="tabular">
                      {formatMoney(c.price * c.quantity)}
                    </strong>
                  </li>
                ))}
              </ul>

              {error ? <p className="checkout-error">{error}</p> : null}

              <div className="checkout-actions">
                <Button type="button" onClick={() => goStep(2)}>Назад</Button>
                <Button type="button" variant="primary" disabled={loading} onClick={submit}>
                  {loading ? "Отправка…" : `Оплатить ${formatMoney(total)}`}
                </Button>
              </div>
            </section>
          )}
        </div>

        <aside className="checkout-summary panel">
          <h3>Ваш заказ</h3>
          <ul className="checkout-summary-list">
            {cart.map((c) => (
              <li key={c.id} className="checkout-summary-item">
                <img src={c.image_url} alt="" width={48} height={48} className="checkout-summary-thumb" />
                <div className="checkout-summary-meta">
                  <span className="checkout-summary-title">{c.title}</span>
                  <span className="muted tabular">
                    {c.quantity} × {formatMoney(c.price)}
                  </span>
                </div>
                <span className="tabular checkout-summary-line">
                  {formatMoney(c.price * c.quantity)}
                </span>
              </li>
            ))}
          </ul>
          <div className="cart-summary-row">
            <span className="muted">Товары</span>
            <span className="tabular">{itemsCount}</span>
          </div>
          <div className="cart-summary-row cart-summary-total">
            <span>Итого</span>
            <span className="kpi tabular" style={{ fontSize: 28 }}>
              {formatMoney(total)}
            </span>
          </div>
          <p className="checkout-secure muted">
            <ShieldCheck size={14} aria-hidden />
            Данные карты маскируются трекером
          </p>
        </aside>
      </div>
    </div>
  );
}

declare global {
  interface Window {
    EfaTracker?: { setFunnelStep?: (n: number) => void; sessionId?: string };
  }
}

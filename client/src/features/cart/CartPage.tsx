import { Link } from "react-router-dom";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { CartItem } from "../../App";
import { formatMoney } from "../../shared/format";
import { Button, EmptyState, QtyStepper } from "../../shared/ui";

export function CartPage({
  cart,
  setCart,
}: {
  cart: CartItem[];
  setCart: React.Dispatch<React.SetStateAction<CartItem[]>>;
}) {
  const total = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  const itemsCount = cart.reduce((s, i) => s + i.quantity, 0);

  function removeItem(item: CartItem) {
    setCart((c) => c.filter((x) => Number(x.id) !== Number(item.id)));
    toast.success("Товар удалён из корзины", { description: item.title });
  }

  function changeQty(item: CartItem, quantity: number) {
    if (quantity < 1) {
      removeItem(item);
      return;
    }
    setCart((c) =>
      c.map((x) => (Number(x.id) === Number(item.id) ? { ...x, quantity } : x)),
    );
  }

  if (!cart.length) {
    return (
      <div className="shop-main">
        <h1>Корзина</h1>
        <EmptyState title="Корзина пуста" text="Добавьте товары из каталога" />
        <div style={{ marginTop: 16 }}>
          <Link to="/catalog"><Button type="button" variant="primary">В каталог</Button></Link>
        </div>
      </div>
    );
  }

  return (
    <div className="shop-main">
      <h1>Корзина</h1>
      <p className="muted" style={{ marginTop: -4, marginBottom: 20 }}>
        {itemsCount} {pluralItems(itemsCount)}
      </p>

      <div className="cart-layout">
        <div className="cart-list" role="table" aria-label="Товары в корзине">
          <div className="cart-list-head" role="row">
            <span role="columnheader">Товар</span>
            <span role="columnheader" className="cart-col-price">Цена</span>
            <span role="columnheader" className="cart-col-qty">Кол-во</span>
            <span role="columnheader" className="cart-col-sum">Сумма</span>
            <span role="columnheader" className="cart-col-actions" aria-hidden />
          </div>

          {cart.map((item) => {
            const line = item.price * item.quantity;
            return (
              <div className="cart-row" role="row" key={item.id}>
                <div className="cart-product" role="cell">
                  <img
                    src={item.image_url}
                    alt=""
                    width={64}
                    height={64}
                    className="cart-thumb"
                  />
                  <div className="cart-product-meta">
                    <Link to={`/catalog/${item.id}`} className="cart-product-title">
                      {item.title}
                    </Link>
                    <span className="cart-product-price-mobile muted tabular">
                      {formatMoney(item.price)}
                    </span>
                  </div>
                </div>

                <div className="cart-col-price tabular" role="cell">
                  {formatMoney(item.price)}
                </div>

                <div className="cart-col-qty" role="cell">
                  <QtyStepper
                    value={item.quantity}
                    onDecrease={() => changeQty(item, item.quantity - 1)}
                    onIncrease={() => changeQty(item, item.quantity + 1)}
                  />
                </div>

                <div className="cart-col-sum tabular" role="cell">
                  {formatMoney(line)}
                </div>

                <div className="cart-col-actions" role="cell">
                  <Button
                    type="button"
                    variant="ghost"
                    className="cart-remove"
                    onClick={() => removeItem(item)}
                    aria-label={`Удалить ${item.title}`}
                  >
                    <Trash2 size={16} />
                    <span className="cart-remove-label">Удалить</span>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        <aside className="cart-summary panel">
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
          <Link to="/checkout" className="cart-checkout-link">
            <Button type="button" variant="primary" className="cart-checkout-btn">
              Оформить заказ
            </Button>
          </Link>
          <Link to="/catalog" className="cart-continue muted">
            Продолжить покупки
          </Link>
        </aside>
      </div>
    </div>
  );
}

function pluralItems(n: number) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return "товар";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "товара";
  return "товаров";
}

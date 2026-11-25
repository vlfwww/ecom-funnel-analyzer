import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "../../shared/api";
import { formatMoney } from "../../shared/format";
import { Button, EmptyState, QtyStepper, Skeleton, StatusBadge } from "../../shared/ui";
import type { CartItem } from "../../App";

type Product = {
  id: number;
  title: string;
  price: number;
  stock: number;
  category: string;
  image_url: string;
  created_at?: string;
};

export function ProductPage({
  onAdd,
  cart,
  setCart,
}: {
  onAdd: (p: Product) => void;
  cart: CartItem[];
  setCart: React.Dispatch<React.SetStateAction<CartItem[]>>;
}) {
  const { id } = useParams();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError("");
      try {
        const res = await apiFetch(`/api/products/${id}`);
        if (res.status === 404) throw new Error("Товар не найден");
        if (!res.ok) throw new Error("Не удалось загрузить товар");
        const data = await res.json();
        if (!cancelled) setProduct(data.product);
      } catch (e) {
        if (!cancelled) {
          setProduct(null);
          setError(e instanceof Error ? e.message : "Ошибка");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  if (loading) {
    return (
      <div className="shop-main">
        <div className="product-detail">
          <Skeleton height={360} />
          <div style={{ display: "grid", gap: 12 }}>
            <Skeleton height={28} />
            <Skeleton height={48} />
            <Skeleton height={80} />
            <Skeleton height={44} />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="shop-main">
        <EmptyState title={error || "Товар не найден"} text="Вернитесь в каталог и выберите другой товар" />
        <p style={{ marginTop: 16 }}>
          <Link to="/catalog">← Назад в каталог</Link>
        </p>
      </div>
    );
  }

  const cartItem = cart.find((c) => Number(c.id) === Number(product.id));
  const inStock = product.stock > 0;

  function changeQty(item: CartItem, quantity: number) {
    if (quantity < 1) {
      setCart((c) => c.filter((x) => Number(x.id) !== Number(item.id)));
      toast.success("Товар удалён из корзины", { description: item.title });
      return;
    }
    setCart((c) =>
      c.map((x) => (Number(x.id) === Number(item.id) ? { ...x, quantity } : x)),
    );
  }

  return (
    <div className="shop-main">
      <Link to="/catalog" className="product-back">
        <ArrowLeft size={16} /> Назад в каталог
      </Link>

      <article className="product-detail">
        <div className="product-detail-media">
          <img
            src={product.image_url || "https://picsum.photos/640"}
            alt={product.title}
          />
        </div>
        <div className="product-detail-body">
          <p className="product-detail-category muted">{product.category}</p>
          <h1>{product.title}</h1>
          <div className="product-detail-meta">
            <StatusBadge
              status={inStock ? "ok" : "danger"}
              label={inStock ? `В наличии · ${product.stock} шт.` : "Нет в наличии"}
            />
          </div>
          <p className="product-detail-price tabular">
            {formatMoney(product.price)}
          </p>
          <p className="product-detail-desc">
            {product.title} из категории «{product.category}». Подходит для повседневных задач
            и комплектации рабочего места. Характеристики уточняйте у менеджера при оформлении заказа.
          </p>
          <div className="product-detail-actions">
            {cartItem ? (
              <QtyStepper
                value={cartItem.quantity}
                max={product.stock}
                onDecrease={() => changeQty(cartItem, cartItem.quantity - 1)}
                onIncrease={() => changeQty(cartItem, cartItem.quantity + 1)}
              />
            ) : (
              <Button
                type="button"
                variant="primary"
                disabled={!inStock}
                onClick={() => onAdd(product)}
              >
                Добавить в корзину
              </Button>
            )}
            <Link to="/cart" className="btn btn-ghost">Перейти в корзину</Link>
          </div>
        </div>
      </article>
    </div>
  );
}

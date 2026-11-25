import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { apiFetch } from "../../shared/api";
import { formatMoney } from "../../shared/format";
import { Button, EmptyState, Field, Input, Pagination, QtyStepper, Select, Skeleton } from "../../shared/ui";
import type { CartItem } from "../../App";

type Product = {
  id: number;
  title: string;
  price: number;
  stock: number;
  category: string;
  image_url: string;
};

const PAGE_SIZE = 4;

const SORT_OPTIONS = [
  { value: "title", label: "По названию" },
  { value: "price_asc", label: "Цена ↑" },
  { value: "price_desc", label: "Цена ↓" },
  { value: "newest", label: "Новинки" },
];

export function CatalogPage({
  onAdd,
  cart,
  setCart,
}: {
  onAdd: (p: Product) => void;
  cart: CartItem[];
  setCart: React.Dispatch<React.SetStateAction<CartItem[]>>;
}) {
  const [items, setItems] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("title");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const t = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE), sort });
        if (q) params.set("q", q);
        if (category) params.set("category", category);
        const res = await apiFetch(`/api/products?${params}`);
        if (!res.ok) throw new Error("Не удалось загрузить каталог");
        const data = await res.json();
        setItems(data.items);
        setTotal(data.total);
        if (Array.isArray(data.categories)) setCategories(data.categories);
        const maxPage = Math.max(1, Math.ceil(Number(data.total) / PAGE_SIZE));
        if (page > maxPage) setPage(maxPage);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Ошибка");
      } finally {
        setLoading(false);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [q, category, sort, page]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const categoryOptions = [
    { value: "", label: "Все категории" },
    ...categories.map((c) => ({ value: c, label: c })),
  ];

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
      <h1>Каталог</h1>
      <p className="muted">Компьютерная техника, периферия и аксессуары.</p>
      <div className="panel catalog-filters">
        <Field label="Поиск">
          <Input value={q} onChange={(e) => { setPage(1); setQ(e.target.value); }} placeholder="Название" />
        </Field>
        <Field label="Категория">
          <Select
            aria-label="Категория"
            value={category}
            options={categoryOptions}
            onChange={(v) => { setPage(1); setCategory(v); }}
          />
        </Field>
        <Field label="Сортировка">
          <Select
            aria-label="Сортировка"
            value={sort}
            options={SORT_OPTIONS}
            onChange={setSort}
          />
        </Field>
      </div>

      {loading ? (
        <div className="grid-products">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="card product-card"><Skeleton height={180} /></div>)}</div>
      ) : error ? (
        <EmptyState title="Ошибка загрузки" text={error} />
      ) : items.length === 0 ? (
        <EmptyState title="Ничего не найдено" text="Измените фильтры или поисковый запрос" />
      ) : (
        <div className="grid-products">
          {items.map((p) => {
            const cartItem = cart.find((c) => Number(c.id) === Number(p.id));
            return (
              <article key={p.id} className="card product-card">
                <Link to={`/catalog/${p.id}`} className="product-card-link">
                  <img
                    src={p.image_url || "https://picsum.photos/400"}
                    alt={p.title}
                    className="product-card-image"
                  />
                  <h3 className="product-card-title">{p.title}</h3>
                  <p className="muted">{p.category} · остаток {p.stock}</p>
                </Link>
                <div className="product-card-footer">
                  <span className="tabular" style={{ fontWeight: 600 }}>{formatMoney(p.price)}</span>
                  {cartItem ? (
                    <QtyStepper
                      value={cartItem.quantity}
                      max={p.stock}
                      onDecrease={() => changeQty(cartItem, cartItem.quantity - 1)}
                      onIncrease={() => changeQty(cartItem, cartItem.quantity + 1)}
                    />
                  ) : (
                    <Button
                      type="button"
                      variant="primary"
                      disabled={p.stock < 1}
                      onClick={(e) => {
                        e.preventDefault();
                        onAdd(p);
                      }}
                    >
                      В корзину
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!loading && !error && items.length > 0 ? (
        <Pagination page={page} pages={pages} onChange={setPage} />
      ) : null}
    </div>
  );
}

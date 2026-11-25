import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  ImageOff,
  ImagePlus,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { apiFetch } from "../../shared/api";
import { formatMoney } from "../../shared/format";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  Select,
  Skeleton,
  StatusBadge,
} from "../../shared/ui";

type Product = {
  id: number;
  title: string;
  price: number;
  stock: number;
  category: string;
  image_url: string;
};

const emptyForm = { title: "", price: 0, stock: 0, category: "", image_url: "" };
const LOW_STOCK = 5;

/** Сжимает фото товара до ≤960×720, JPEG ~0.82 */
async function compressProductImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Выберите изображение (JPEG, PNG или WebP)");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Файл слишком большой (макс. 10 МБ)");
  }

  const bitmap = await createImageBitmap(file);
  const maxW = 960;
  const maxH = 720;
  const scale = Math.min(1, maxW / bitmap.width, maxH / bitmap.height);
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Не удалось обработать изображение");
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  let quality = 0.82;
  let dataUrl = canvas.toDataURL("image/jpeg", quality);
  while (dataUrl.length > 450_000 && quality > 0.5) {
    quality -= 0.08;
    dataUrl = canvas.toDataURL("image/jpeg", quality);
  }
  if (dataUrl.length > 480_000) {
    throw new Error("Не удалось сжать фото — попробуйте другое изображение");
  }
  return dataUrl;
}

function stockTone(stock: number): "ok" | "warn" | "danger" {
  if (stock <= 0) return "danger";
  if (stock <= LOW_STOCK) return "warn";
  return "ok";
}

function stockLabel(stock: number) {
  if (stock <= 0) return "Нет в наличии";
  if (stock <= LOW_STOCK) return `Мало · ${stock}`;
  return `${stock} шт.`;
}

function pluralProducts(n: number) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return "товар";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "товара";
  return "товаров";
}

export function AdminProductsPage() {
  const fileId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [qDraft, setQDraft] = useState("");
  const [category, setCategory] = useState("");
  const [stockFilter, setStockFilter] = useState<"all" | "low" | "out">("all");
  const [loading, setLoading] = useState(true);
  const [edit, setEdit] = useState<Partial<Product> | null>(null);
  const [removeId, setRemoveId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [imageBusy, setImageBusy] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setQ(qDraft.trim()), 220);
    return () => clearTimeout(t);
  }, [qDraft]);

  async function load() {
    setLoading(true);
    const params = new URLSearchParams({ limit: "96", sort: "newest" });
    if (q) params.set("q", q);
    if (category) params.set("category", category);
    const res = await apiFetch(`/api/products?${params}`);
    if (res.ok) {
      const data = await res.json();
      setItems(data.items);
      if (Array.isArray(data.categories)) setCategories(data.categories);
    }
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, [q, category]);

  const filtered = useMemo(() => {
    if (stockFilter === "out") return items.filter((p) => p.stock <= 0);
    if (stockFilter === "low") return items.filter((p) => p.stock > 0 && p.stock <= LOW_STOCK);
    return items;
  }, [items, stockFilter]);

  const stats = useMemo(() => {
    const low = items.filter((p) => p.stock > 0 && p.stock <= LOW_STOCK).length;
    const out = items.filter((p) => p.stock <= 0).length;
    const value = items.reduce((s, p) => s + Number(p.price) * Number(p.stock), 0);
    return { low, out, value, count: items.length, cats: categories.length };
  }, [items, categories]);

  async function onImagePick(file: File | null) {
    if (!file || !edit) return;
    setImageBusy(true);
    try {
      const dataUrl = await compressProductImage(file);
      setEdit({ ...edit, image_url: dataUrl });
      toast.success("Фото готово к сохранению");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Ошибка загрузки фото");
    } finally {
      setImageBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function save() {
    if (!edit) return;
    setError("");
    if (!edit.title || edit.price == null || edit.stock == null || !edit.category) {
      setError("Заполните обязательные поля");
      return;
    }
    setSaving(true);
    const body = {
      title: edit.title,
      price: Number(edit.price),
      stock: Number(edit.stock),
      category: edit.category,
      image_url: edit.image_url || "",
    };
    const res = await apiFetch(edit.id ? `/api/products/${edit.id}` : "/api/products", {
      method: edit.id ? "PATCH" : "POST",
      body: JSON.stringify(body),
    });
    setSaving(false);
    if (!res.ok) {
      setError("Ошибка сохранения");
      toast.error("Не удалось сохранить товар");
      return;
    }
    toast.success(edit.id ? "Товар обновлён" : "Товар добавлен", {
      description: String(edit.title),
    });
    setEdit(null);
    await load();
  }

  async function remove() {
    if (!removeId) return;
    const res = await apiFetch(`/api/products/${removeId}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Не удалось удалить товар");
      return;
    }
    toast.success("Товар удалён");
    setRemoveId(null);
    await load();
  }

  const categoryOptions = [
    { value: "", label: "Все категории" },
    ...categories.map((c) => ({ value: c, label: c })),
  ];

  const stockChips = [
    { value: "all" as const, label: "Все" },
    { value: "low" as const, label: `Мало (${stats.low})` },
    { value: "out" as const, label: `Нет (${stats.out})` },
  ];

  return (
    <div className="adm-page">
      <header className="adm-header">
        <div>
          <h1>Товары</h1>
          <p className="muted adm-lead">
            {loading
              ? "Загружаем каталог…"
              : `${stats.count} ${pluralProducts(stats.count)} · ${stats.cats} категорий`}
          </p>
        </div>
        {!loading ? (
          <div className="adm-kpis" aria-label="Сводка по товарам">
            <div className="adm-kpi">
              <span className="muted">На складе</span>
              <strong className="tabular">{formatMoney(stats.value)}</strong>
            </div>
            <div className={`adm-kpi${stats.low ? " adm-kpi-warn" : ""}`}>
              <span className="muted">Мало остатков</span>
              <strong className="tabular">{stats.low}</strong>
            </div>
            <div className={`adm-kpi${stats.out ? " adm-kpi-danger" : ""}`}>
              <span className="muted">Нет в наличии</span>
              <strong className="tabular">{stats.out}</strong>
            </div>
          </div>
        ) : null}
      </header>

      <div className="adm-toolbar adm-toolbar-products">
        <div className="adm-search">
          <Search size={16} aria-hidden />
          <input
            value={qDraft}
            onChange={(e) => setQDraft(e.target.value)}
            placeholder="Поиск по названию"
            aria-label="Поиск товаров"
          />
        </div>
        <div className="adm-toolbar-right">
          <div className="adm-cat-select">
            <Select
              value={category}
              onChange={setCategory}
              options={categoryOptions}
              aria-label="Категория"
            />
          </div>
          <div className="orders-filters" role="tablist" aria-label="Фильтр по остатку">
            {stockChips.map((f) => (
              <button
                key={f.value}
                type="button"
                role="tab"
                aria-selected={stockFilter === f.value}
                className={`orders-chip${stockFilter === f.value ? " is-active" : ""}`}
                onClick={() => setStockFilter(f.value)}
              >
                {f.label}
              </button>
            ))}
          </div>
          <Button type="button" variant="primary" onClick={() => setEdit({ ...emptyForm })}>
            <Plus size={16} aria-hidden />
            Добавить
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="adm-products-grid" aria-busy="true">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="adm-product-card is-skeleton">
              <Skeleton height={140} />
              <Skeleton height={18} />
              <Skeleton height={14} />
            </div>
          ))}
        </div>
      ) : !filtered.length ? (
        <div className="orders-empty">
          <div className="orders-empty-icon" aria-hidden>
            <Package size={28} />
          </div>
          <EmptyState
            title={q || category || stockFilter !== "all" ? "Ничего не найдено" : "Товаров нет"}
            text={
              q || category || stockFilter !== "all"
                ? "Измените фильтры или добавьте новый товар"
                : "Добавьте первый товар в каталог"
            }
          />
          <div className="orders-empty-actions">
            {q || category || stockFilter !== "all" ? (
              <Button
                type="button"
                onClick={() => {
                  setQDraft("");
                  setQ("");
                  setCategory("");
                  setStockFilter("all");
                }}
              >
                Сбросить
              </Button>
            ) : null}
            <Button type="button" variant="primary" onClick={() => setEdit({ ...emptyForm })}>
              <Plus size={16} aria-hidden />
              Добавить товар
            </Button>
          </div>
        </div>
      ) : (
        <div className="adm-products-grid">
          {filtered.map((p, idx) => (
            <ProductCard
              key={p.id}
              product={p}
              style={{ animationDelay: `${Math.min(idx, 12) * 30}ms` }}
              onEdit={() => setEdit(p)}
              onRemove={() => setRemoveId(p.id)}
            />
          ))}
        </div>
      )}

      {edit ? (
        <Modal
          title={edit.id ? "Редактирование" : "Новый товар"}
          onClose={() => {
            setEdit(null);
            setError("");
          }}
        >
          <div className="adm-product-form">
            <div className="adm-product-preview">
              {edit.image_url ? (
                <img src={edit.image_url} alt="" />
              ) : (
                <div className="adm-product-preview-empty">
                  <ImageOff size={28} aria-hidden />
                  <span className="muted">Загрузите фото товара</span>
                </div>
              )}
            </div>
            <input
              id={fileId}
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => void onImagePick(e.target.files?.[0] ?? null)}
            />
            <div className="adm-image-actions">
              <Button
                type="button"
                disabled={imageBusy}
                onClick={() => fileRef.current?.click()}
              >
                <ImagePlus size={16} aria-hidden />
                {imageBusy
                  ? "Обработка…"
                  : edit.image_url
                    ? "Сменить фото"
                    : "Загрузить фото"}
              </Button>
              {edit.image_url ? (
                <Button
                  type="button"
                  disabled={imageBusy}
                  onClick={() => setEdit({ ...edit, image_url: "" })}
                >
                  Убрать
                </Button>
              ) : null}
            </div>
            <Field label="Название" error={!edit.title && error ? "Обязательное поле" : undefined}>
              <Input
                value={edit.title || ""}
                onChange={(e) => setEdit({ ...edit, title: e.target.value })}
                placeholder="Например, Клавиатура механическая"
              />
            </Field>
            <div className="adm-form-row">
              <Field label="Цена, Br" error={edit.price == null && error ? "—" : undefined}>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={edit.price ?? 0}
                  onChange={(e) => setEdit({ ...edit, price: Number(e.target.value) })}
                />
              </Field>
              <Field label="Остаток">
                <Input
                  type="number"
                  min={0}
                  value={edit.stock ?? 0}
                  onChange={(e) => setEdit({ ...edit, stock: Number(e.target.value) })}
                />
              </Field>
            </div>
            <Field label="Категория" error={!edit.category && error ? "Обязательное поле" : undefined}>
              <Input
                value={edit.category || ""}
                onChange={(e) => setEdit({ ...edit, category: e.target.value })}
                list="adm-product-categories"
                placeholder="Периферия"
              />
              <datalist id="adm-product-categories">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </Field>
            {error ? <p className="adm-form-error">{error}</p> : null}
            <div className="adm-form-actions">
              <Button type="button" onClick={() => setEdit(null)}>
                Отмена
              </Button>
              <Button type="button" variant="primary" disabled={saving || imageBusy} onClick={save}>
                {saving ? "Сохранение…" : "Сохранить"}
              </Button>
            </div>
          </div>
        </Modal>
      ) : null}

      {removeId ? (
        <ConfirmDialog
          title="Удалить товар?"
          text="Действие необратимо — товар исчезнет из каталога"
          onCancel={() => setRemoveId(null)}
          onConfirm={remove}
        />
      ) : null}
    </div>
  );
}

function ProductCard({
  product,
  onEdit,
  onRemove,
  style,
}: {
  product: Product;
  onEdit: () => void;
  onRemove: () => void;
  style?: CSSProperties;
}) {
  const tone = stockTone(product.stock);

  return (
    <article className="adm-product-card" style={style}>
      <div className="adm-product-media">
        {product.image_url ? (
          <img src={product.image_url} alt="" loading="lazy" />
        ) : (
          <div className="adm-product-media-empty">
            <ImageOff size={22} aria-hidden />
          </div>
        )}
        <span className="adm-product-cat">{product.category || "Без категории"}</span>
        {tone !== "ok" ? (
          <span className={`adm-product-stock-flag is-${tone}`}>
            <AlertTriangle size={12} aria-hidden />
            {tone === "danger" ? "Нет" : "Мало"}
          </span>
        ) : null}
      </div>
      <div className="adm-product-body">
        <h3 className="adm-product-title">{product.title}</h3>
        <div className="adm-product-meta">
          <strong className="tabular">{formatMoney(product.price)}</strong>
          <StatusBadge status={tone} label={stockLabel(product.stock)} />
        </div>
        <div className="adm-product-actions">
          <Button type="button" onClick={onEdit}>
            <Pencil size={14} aria-hidden />
            Изменить
          </Button>
          <Button type="button" variant="danger" onClick={onRemove} aria-label="Удалить">
            <Trash2 size={14} aria-hidden />
          </Button>
        </div>
      </div>
    </article>
  );
}

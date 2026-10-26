import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "../../shared/api";
import { PageSkeleton } from "../../shared/components/PageSkeleton";

interface OrderRecord {
  id: number | string;
  session_uuid: string;
  total_amount: number | string;
  status: string;
  customer_name: string;
  phone: string;
  address: string;
  created_at?: string;
  items: {
    product_id: number | string | null;
    product_name: string;
    quantity: number;
    unit_price: number | string;
  }[];
}

const getErrorMessage = async (response: Response) => {
  const body: unknown = await response.json().catch(() => null);
  if (
    body &&
    typeof body === "object" &&
    "message" in body &&
    typeof body.message === "string"
  ) {
    return body.message;
  }
  return `Ошибка сервера (${response.status})`;
};

const statusLabels: Record<string, string> = {
  processing: "В обработке",
  shipped: "Передан в доставку",
  delivered: "Доставлен",
  cancelled: "Отменён",
};

export const OrdersView = ({ personal = false }: { personal?: boolean }) => {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState("all");
  const [periodCutoff, setPeriodCutoff] = useState(0);
  const [sort, setSort] = useState("newest");
  const [status, setStatus] = useState("all");

  useEffect(() => {
    let isMounted = true;
    apiFetch(personal ? "/api/orders/me" : "/api/orders")
      .then(async (response) => {
        if (!response.ok) throw new Error(await getErrorMessage(response));
        const data: OrderRecord[] = await response.json();
        if (isMounted) setOrders(data);
      })
      .catch((requestError: unknown) => {
        console.error("Order list request failed:", requestError);
        if (isMounted) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Не удалось загрузить список заказов",
          );
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [personal]);

  const changeStatus = async (orderId: number | string, nextStatus: string) => {
    setError("");
    try {
      const response = await apiFetch(`/api/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!response.ok) throw new Error(await getErrorMessage(response));
      setOrders((current) =>
        current.map((order) =>
          order.id === orderId ? { ...order, status: nextStatus } : order,
        ),
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось изменить статус заказа",
      );
    }
  };

  const visibleOrders = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("ru");
    return orders
      .filter((order) => {
        const orderText = [
          order.id,
          order.customer_name,
          ...order.items.map((item) => item.product_name),
        ].join(" ").toLocaleLowerCase("ru");
        const date = order.created_at ? new Date(order.created_at).getTime() : 0;
        return (
          (!query || orderText.includes(query)) &&
          (status === "all" || order.status === status) &&
          date >= periodCutoff
        );
      })
      .sort((first, second) => {
        if (sort === "amount-asc") return Number(first.total_amount) - Number(second.total_amount);
        if (sort === "amount-desc") return Number(second.total_amount) - Number(first.total_amount);
        const dateDiff = new Date(first.created_at ?? 0).getTime() - new Date(second.created_at ?? 0).getTime();
        return sort === "oldest" ? dateDiff : -dateDiff;
      });
  }, [orders, periodCutoff, search, sort, status]);

  return (
    <section className="mx-auto my-8 w-full max-w-6xl rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 md:p-8">
      <div className="mb-7 text-center">
        {!personal && <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-sky-700">
          Панель администратора
        </p>}
        <h1 className="text-2xl font-bold text-slate-900">
          {personal ? "Мои заказы" : "Заказы пользователей"}
        </h1>
      </div>
      {error ? (
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">
          {error}
        </p>
      ) : loading ? (
        <PageSkeleton rows={3} />
      ) : (
        <>
        <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <input
            type="search"
            aria-label="Поиск по заказам"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Номер или товар"
            className="min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
          />
          <select
            aria-label="Фильтр заказов по периоду"
            value={period}
            onChange={(event) => {
              const selectedPeriod = event.target.value;
              setPeriod(selectedPeriod);
              setPeriodCutoff(
                selectedPeriod === "all"
                  ? 0
                  : Date.now() - Number(selectedPeriod) * 24 * 60 * 60 * 1000,
              );
            }}
            className="min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
          >
            <option value="all">За всё время</option>
            <option value="7">За последние 7 дней</option>
            <option value="30">За последние 30 дней</option>
            <option value="365">За последний год</option>
          </select>
          <select
            aria-label="Фильтр по статусу заказа"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
          >
            <option value="all">Все статусы</option>
            {Object.entries(statusLabels).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
          <select
            aria-label="Сортировка заказов"
            value={sort}
            onChange={(event) => setSort(event.target.value)}
            className="min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
          >
            <option value="newest">Сначала новые</option>
            <option value="oldest">Сначала старые</option>
            <option value="amount-desc">Сначала дороже</option>
            <option value="amount-asc">Сначала дешевле</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[58rem] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Заказ</th>
                <th className="px-4 py-3 font-medium">Покупатель</th>
                <th className="px-4 py-3 font-medium">Телефон и адрес</th>
                <th className="px-4 py-3 font-medium">Состав заказа</th>
                <th className="px-4 py-3 font-medium">Сумма</th>
                <th className="px-4 py-3 font-medium">Статус заказа</th>
                <th className="px-4 py-3 font-medium">Дата</th>
              </tr>
            </thead>
            <tbody>
              {visibleOrders.map((order) => (
                <tr key={order.id} className="border-b border-slate-100 align-top">
                  <td className="px-4 py-3 font-medium text-slate-800">
                    #{order.id}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {order.customer_name}
                  </td>
                  <td className="max-w-80 px-4 py-3 text-slate-600">
                    <div>{order.phone}</div>
                    <div className="mt-1 whitespace-normal">{order.address}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    <ul className="space-y-1">
                      {order.items.map((item, index) => (
                        <li key={`${item.product_id ?? item.product_name}-${index}`}>
                          {item.product_name} × {item.quantity} —{" "}
                          {Number(item.unit_price).toLocaleString("ru-RU")} руб.
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-800">
                    {Number(order.total_amount).toLocaleString("ru-RU")} руб.
                  </td>
                  <td className="px-4 py-3">
                    {personal ? (
                      <span className="whitespace-nowrap text-slate-700">
                        {statusLabels[order.status] ?? statusLabels.processing}
                      </span>
                    ) : (
                      <select
                        aria-label={`Статус заказа ${order.id}`}
                        value={order.status ?? "processing"}
                        onChange={(event) => void changeStatus(order.id, event.target.value)}
                        className="min-w-40 rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs"
                      >
                        {Object.entries(statusLabels).map(([key, label]) => (
                          <option key={key} value={key}>{label}</option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                    {order.created_at
                      ? new Date(order.created_at).toLocaleString("ru-RU")
                      : "—"}
                  </td>
                </tr>
              ))}
              {visibleOrders.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    {orders.length ? "Заказы не найдены." : "Заказов пока нет."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        </>
      )}
    </section>
  );
};

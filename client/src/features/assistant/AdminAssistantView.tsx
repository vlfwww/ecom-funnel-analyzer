import { useState } from "react";
import { apiFetch } from "../../shared/api";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export const AdminAssistantView = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content: "Здравствуйте! Помогу интерпретировать показатели магазина и найти проблемные этапы воронки.",
    },
  ]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const sendMessage = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = draft.trim();
    if (!message || sending) return;
    const history = [...messages, { role: "user" as const, content: message }];
    setMessages(history);
    setDraft("");
    setError("");
    setSending(true);
    try {
      const response = await apiFetch("/api/admin/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          history: messages.slice(-10),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? "Помощник не ответил");
      if (typeof result.reply !== "string") throw new Error("Получен некорректный ответ помощника");
      setMessages((current) => [
        ...current,
        { role: "assistant", content: result.reply },
      ]);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось отправить сообщение",
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="mx-auto my-6 flex h-[min(75vh,720px)] min-h-[420px] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 p-4 sm:p-6">
        <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">ИИ-помощник администратора</h1>
        <p className="mt-1 text-sm text-slate-500">
          Ответы используют только агрегированные показатели заказов. Без настроенного провайдера доступен локальный аналитический режим.
        </p>
      </div>
      <div aria-live="polite" className="flex-1 space-y-3 overflow-y-auto p-3 sm:p-5">
        {messages.map((item, index) => (
          <div
            key={`${index}-${item.role}`}
            className={`max-w-[95%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm sm:max-w-[85%] ${
              item.role === "user"
                ? "ml-auto bg-sky-600 text-white"
                : "mr-auto bg-slate-100 text-slate-800"
            }`}
          >
            {item.content}
          </div>
        ))}
        {sending && <p className="text-sm text-slate-500">Помощник формирует ответ…</p>}
      </div>
      <div className="border-t border-slate-200 p-3 sm:p-4">
        {error && <p role="alert" className="mb-2 text-sm text-red-700">{error}</p>}
        <form onSubmit={sendMessage} className="flex min-w-0 gap-2">
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={2000}
            placeholder="Напишите вопрос…"
            aria-label="Сообщение ИИ-помощнику"
            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-900 sm:px-4"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            className="shrink-0 rounded-xl bg-sky-600 px-3 py-3 text-sm font-semibold text-white disabled:opacity-50 sm:px-5"
          >
            Отправить
          </button>
        </form>
      </div>
    </section>
  );
};

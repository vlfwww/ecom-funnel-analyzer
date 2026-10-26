import { useState } from "react";
import { z } from "zod";
import { apiFetch } from "../../shared/api";

const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Введите текущий пароль"),
  newPassword: z
    .string()
    .min(8, "Новый пароль должен содержать не менее 8 символов")
    .max(72, "Пароль слишком длинный"),
  confirmation: z.string(),
}).refine((data) => data.newPassword === data.confirmation, {
  path: ["confirmation"],
  message: "Пароли не совпадают",
});

interface SettingsViewProps {
  darkMode: boolean;
  onDarkModeChange: (enabled: boolean) => void;
}

export const SettingsView = ({
  darkMode,
  onDarkModeChange,
}: SettingsViewProps) => {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  const submitPassword = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setNotice("");
    const validation = passwordSchema.safeParse({
      currentPassword,
      newPassword,
      confirmation,
    });
    if (!validation.success) {
      setError(validation.error.issues[0]?.message ?? "Проверьте введённые данные");
      return;
    }

    setLoading(true);
    try {
      const response = await apiFetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? "Не удалось изменить пароль");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmation("");
      setNotice("Пароль успешно изменён.");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Ошибка соединения с сервером",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="mx-auto my-8 w-full max-w-2xl space-y-5 px-3 sm:px-0">
      <h1 className="text-center text-2xl font-bold text-slate-900">Настройки</h1>
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <h2 className="mb-4 text-lg font-semibold text-slate-900">Оформление</h2>
        <label className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-700">
          <span>Тёмная тема</span>
          <input
            type="checkbox"
            role="switch"
            checked={darkMode}
            onChange={(event) => onDarkModeChange(event.target.checked)}
            className="h-5 w-5 accent-sky-600"
          />
        </label>
      </div>
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <h2 className="mb-4 text-lg font-semibold text-slate-900">Смена пароля</h2>
        {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}
        <form onSubmit={submitPassword} className="space-y-4">
          <label className="block text-sm font-medium text-slate-700">
            Текущий пароль
            <input
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-slate-900"
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Новый пароль
            <input
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-slate-900"
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Повторите новый пароль
            <input
              type="password"
              autoComplete="new-password"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-slate-900"
            />
          </label>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-sky-600 px-5 py-3 font-semibold text-white disabled:opacity-60 sm:w-auto"
          >
            {loading ? "Сохраняем…" : "Изменить пароль"}
          </button>
        </form>
      </div>
    </section>
  );
};

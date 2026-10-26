import React, { useState } from "react";
import { z } from "zod";
import { API_URL, setAccessToken } from "../../shared/api";

interface AuthModalProps {
  onLoginSuccess: (user: { email: string; role: string }, registered: boolean) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ onLoginSuccess }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const schema = isLogin
      ? z.object({
          email: z.string().trim().email("Введите корректный адрес электронной почты"),
          password: z.string().min(1, "Введите пароль"),
        })
      : z.object({
          email: z.string().trim().email("Введите корректный адрес электронной почты"),
          password: z.string().min(8, "Пароль должен содержать не менее 8 символов").max(72, "Пароль слишком длинный"),
          confirmation: z.string(),
        }).refine((value) => value.password === value.confirmation, {
          path: ["confirmation"],
          message: "Пароли не совпадают",
        });
    const validation = schema.safeParse(
      isLogin ? { email, password } : { email, password, confirmation },
    );
    if (!validation.success) {
      setError(validation.error.issues[0]?.message ?? "Проверьте введённые данные");
      return;
    }
    const endpoint = isLogin ? "/api/auth/login" : "/api/auth/register";

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (res.ok && data.success && typeof data.accessToken === "string") {
        setAccessToken(data.accessToken);
        onLoginSuccess(data.user, !isLogin);
      } else {
        setError(data.message || "Не удалось выполнить вход");
      }
    } catch {
      setError("Ошибка соединения с сервером");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="mx-auto my-8 w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      <div className="mb-7 text-center">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-sky-700">
          Northstar Market
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {isLogin ? "Вход в аккаунт" : "Создание аккаунта"}
        </h1>
      </div>
      {error && (
        <div className="mb-4 p-3 bg-red-50 text-red-600 rounded-lg text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            Электронная почта
          </label>
          <input
            type="email"
            required
            autoComplete="email"
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:ring-4 focus:ring-sky-100"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            Пароль
          </label>
          <input
            type="password"
            required
            minLength={8}
            autoComplete={isLogin ? "current-password" : "new-password"}
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-800 outline-none transition focus:border-sky-500 focus:ring-4 focus:ring-sky-100"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {!isLogin && (
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Подтверждение пароля
            </label>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-800 outline-none transition focus:border-sky-500 focus:ring-4 focus:ring-sky-100"
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
            />
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-sky-600 py-3 font-semibold text-white shadow-sm transition hover:bg-sky-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 disabled:opacity-60"
        >
          {loading ? "Подождите…" : isLogin ? "Войти" : "Зарегистрироваться"}
        </button>
      </form>

      <button
        type="button"
        className="mt-6 w-full text-center text-sm font-medium text-slate-500 transition hover:text-sky-700"
        onClick={() => {
          setIsLogin(!isLogin);
          setError("");
          setConfirmation("");
        }}
      >
        {isLogin
          ? "Нет аккаунта? Зарегистрируйтесь"
          : "Уже есть аккаунт? Войдите"}
      </button>
    </section>
  );
};

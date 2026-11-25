import { useEffect, useId, useRef, useState } from "react";
import { Camera, KeyRound, ShieldCheck, UserRound } from "lucide-react";
import { toast } from "sonner";
import {
  apiFetch,
  updateStoredUser,
  type User,
} from "../../shared/api";
import { formatByPhone, isByPhoneComplete } from "../../shared/format";
import { Button, Field, Input } from "../../shared/ui";

type ProfileForm = {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  address: string;
  avatar_url: string;
};

const emptyProfile: ProfileForm = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  address: "",
  avatar_url: "",
};

const roleLabels: Record<string, string> = {
  client: "Покупатель",
  analyst: "Аналитик",
  admin: "Администратор",
};

function initials(form: ProfileForm, login: string) {
  const a = form.first_name.trim().charAt(0);
  const b = form.last_name.trim().charAt(0);
  if (a || b) return `${a}${b}`.toUpperCase();
  return (login || form.email || "?").charAt(0).toUpperCase();
}

/** Сжимает фото до квадрата ≤512px, JPEG ~quality 0.85 */
async function compressAvatar(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Выберите изображение (JPEG, PNG или WebP)");
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error("Файл слишком большой (макс. 8 МБ)");
  }

  const bitmap = await createImageBitmap(file);
  const size = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - size) / 2;
  const sy = (bitmap.height - size) / 2;
  const out = Math.min(512, size);
  const canvas = document.createElement("canvas");
  canvas.width = out;
  canvas.height = out;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Не удалось обработать изображение");
  ctx.drawImage(bitmap, sx, sy, size, size, 0, 0, out, out);
  bitmap.close();

  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  if (dataUrl.length > 350_000) {
    throw new Error("Не удалось сжать фото — попробуйте другое изображение");
  }
  return dataUrl;
}

export function ProfilePage({
  user,
  onUserUpdate,
}: {
  user: User;
  onUserUpdate: (u: User) => void;
}) {
  const fileId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pwdSaving, setPwdSaving] = useState(false);
  const [form, setForm] = useState<ProfileForm>(emptyProfile);
  const [errors, setErrors] = useState<Partial<Record<keyof ProfileForm, string>>>({});
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwdErrors, setPwdErrors] = useState<{
    current?: string;
    next?: string;
    confirm?: string;
  }>({});

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      try {
        const res = await apiFetch("/api/auth/me");
        if (!res.ok) throw new Error("load");
        const data = await res.json();
        if (!alive) return;
        const u = data.user as User;
        setForm({
          first_name: u.first_name || "",
          last_name: u.last_name || "",
          email: u.email || u.login || "",
          phone: u.phone ? formatByPhone(u.phone) : "",
          address: u.address || "",
          avatar_url: u.avatar_url || "",
        });
        updateStoredUser(u);
        onUserUpdate(u);
      } catch {
        if (alive) toast.error("Не удалось загрузить профиль");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
    // setUser стабилен; грузим профиль один раз при монтировании
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function setField<K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  function validateProfile(): boolean {
    const next: typeof errors = {};
    if (!form.email.trim()) next.email = "Укажите e-mail";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = "Некорректный e-mail";
    }
    if (form.phone && form.phone.replace(/\D/g, "").length > 0 && !isByPhoneComplete(form.phone)) {
      next.phone = "Формат: +375 (XX) XXX-XX-XX";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function onAvatarPick(file: File | null) {
    if (!file) return;
    try {
      const dataUrl = await compressAvatar(file);
      setField("avatar_url", dataUrl);
      toast.success("Фото готово к сохранению");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Ошибка загрузки фото");
    }
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!validateProfile()) return;
    setSaving(true);
    try {
      const res = await apiFetch("/api/auth/profile", {
        method: "PATCH",
        body: JSON.stringify({
          first_name: form.first_name.trim(),
          last_name: form.last_name.trim(),
          email: form.email.trim().toLowerCase(),
          phone: form.phone.trim(),
          address: form.address.trim(),
          avatar_url: form.avatar_url,
        }),
      });
      if (res.status === 409) {
        setErrors((prev) => ({ ...prev, email: "Этот e-mail уже занят" }));
        toast.error("E-mail уже используется");
        return;
      }
      if (!res.ok) {
        toast.error("Не удалось сохранить профиль");
        return;
      }
      const data = await res.json();
      const nextUser = data.user as User;
      updateStoredUser(nextUser);
      onUserUpdate(nextUser);
      setForm({
        first_name: nextUser.first_name || "",
        last_name: nextUser.last_name || "",
        email: nextUser.email || nextUser.login || "",
        phone: nextUser.phone || "",
        address: nextUser.address || "",
        avatar_url: nextUser.avatar_url || "",
      });
      toast.success("Профиль обновлён");
    } finally {
      setSaving(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    const next: typeof pwdErrors = {};
    if (!currentPassword) next.current = "Введите текущий пароль";
    if (!newPassword) next.next = "Введите новый пароль";
    else if (newPassword.length < 8) next.next = "Не короче 8 символов";
    if (!confirmPassword) next.confirm = "Подтвердите пароль";
    else if (confirmPassword !== newPassword) next.confirm = "Пароли не совпадают";
    setPwdErrors(next);
    if (Object.keys(next).length) return;

    setPwdSaving(true);
    try {
      const res = await apiFetch("/api/auth/password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      if (res.status === 401) {
        setPwdErrors({ current: "Неверный текущий пароль" });
        toast.error("Неверный текущий пароль");
        return;
      }
      if (!res.ok) {
        toast.error("Не удалось сменить пароль");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwdErrors({});
      toast.success("Пароль изменён");
    } finally {
      setPwdSaving(false);
    }
  }

  const displayName =
    [form.first_name, form.last_name].filter(Boolean).join(" ") || user.login;

  if (loading) {
    return (
      <main className="shop-main profile-page">
        <div className="profile-skeleton">
          <div className="skeleton" style={{ height: 180, borderRadius: 16 }} />
          <div className="skeleton" style={{ height: 320, borderRadius: 16, marginTop: 16 }} />
        </div>
      </main>
    );
  }

  return (
    <main className="shop-main profile-page">
      <section className="profile-hero" aria-label="Шапка профиля">
        <div className="profile-hero-glow" aria-hidden />
        <div className="profile-hero-inner">
          <div className="profile-avatar-wrap">
            <button
              type="button"
              className="profile-avatar"
              onClick={() => fileRef.current?.click()}
              aria-label="Изменить фотографию"
            >
              {form.avatar_url ? (
                <img src={form.avatar_url} alt="" />
              ) : (
                <span className="profile-avatar-fallback">{initials(form, user.login)}</span>
              )}
              <span className="profile-avatar-overlay">
                <Camera size={18} aria-hidden />
              </span>
            </button>
            <input
              ref={fileRef}
              id={fileId}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(e) => onAvatarPick(e.target.files?.[0] ?? null)}
            />
          </div>
          <div className="profile-hero-copy">
            <p className="profile-kicker">Личный кабинет</p>
            <h1>{displayName}</h1>
            <p className="muted profile-hero-meta">
              <span className="profile-role-pill">{roleLabels[user.role] || user.role}</span>
              <span>{form.email || user.login}</span>
            </p>
          </div>
        </div>
      </section>

      <div className="profile-grid">
        <form className="panel profile-card" onSubmit={saveProfile}>
          <div className="profile-card-head">
            <UserRound size={18} aria-hidden />
            <div>
              <h2>Персональные данные</h2>
              <p className="muted">Имя, контакты и адрес доставки</p>
            </div>
          </div>

          <div className="profile-fields-2">
            <Field label="Имя" error={errors.first_name}>
              <Input
                value={form.first_name}
                onChange={(e) => setField("first_name", e.target.value)}
                autoComplete="given-name"
                aria-invalid={Boolean(errors.first_name)}
                placeholder="Иван"
              />
            </Field>
            <Field label="Фамилия" error={errors.last_name}>
              <Input
                value={form.last_name}
                onChange={(e) => setField("last_name", e.target.value)}
                autoComplete="family-name"
                aria-invalid={Boolean(errors.last_name)}
                placeholder="Иванов"
              />
            </Field>
          </div>

          <Field label="E-mail" error={errors.email}>
            <Input
              type="email"
              value={form.email}
              onChange={(e) => setField("email", e.target.value)}
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              placeholder="name@example.com"
            />
          </Field>

          <Field label="Номер телефона" error={errors.phone}>
            <Input
              type="tel"
              value={form.phone}
              onChange={(e) => setField("phone", formatByPhone(e.target.value))}
              autoComplete="tel"
              aria-invalid={Boolean(errors.phone)}
              placeholder="+375 (29) 123-45-67"
              inputMode="tel"
            />
          </Field>

          <Field label="Домашний адрес" error={errors.address}>
            <textarea
              value={form.address}
              onChange={(e) => setField("address", e.target.value)}
              autoComplete="street-address"
              rows={3}
              placeholder="г. Минск, ул. Независимости, 1"
            />
          </Field>

          <div className="profile-actions">
            <label htmlFor={fileId} className="btn btn-ghost profile-photo-btn">
              <Camera size={16} aria-hidden />
              {form.avatar_url ? "Сменить фото" : "Загрузить фото"}
            </label>
            {form.avatar_url ? (
              <Button
                type="button"
                onClick={() => setField("avatar_url", "")}
              >
                Убрать фото
              </Button>
            ) : null}
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? "Сохранение…" : "Сохранить данные"}
            </Button>
          </div>
        </form>

        <form className="panel profile-card profile-card-secure" onSubmit={changePassword}>
          <div className="profile-card-head">
            <KeyRound size={18} aria-hidden />
            <div>
              <h2>Смена пароля</h2>
              <p className="muted">Текущий пароль и двойное подтверждение</p>
            </div>
          </div>

          <Field label="Текущий пароль" error={pwdErrors.current}>
            <Input
              type="password"
              value={currentPassword}
              onChange={(e) => {
                setCurrentPassword(e.target.value);
                if (pwdErrors.current) setPwdErrors((p) => ({ ...p, current: undefined }));
              }}
              autoComplete="current-password"
              aria-invalid={Boolean(pwdErrors.current)}
              required
            />
          </Field>
          <Field label="Новый пароль" error={pwdErrors.next}>
            <Input
              type="password"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (pwdErrors.next) setPwdErrors((p) => ({ ...p, next: undefined }));
              }}
              autoComplete="new-password"
              aria-invalid={Boolean(pwdErrors.next)}
              required
            />
          </Field>
          <Field label="Подтвердите новый пароль" error={pwdErrors.confirm}>
            <Input
              type="password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (pwdErrors.confirm) setPwdErrors((p) => ({ ...p, confirm: undefined }));
              }}
              autoComplete="new-password"
              aria-invalid={Boolean(pwdErrors.confirm)}
              required
            />
          </Field>

          <div className="profile-secure-note">
            <ShieldCheck size={16} aria-hidden />
            <span>Пароль хранится в виде bcrypt-хеша. Минимум 8 символов.</span>
          </div>

          <div className="profile-actions">
            <Button type="submit" variant="primary" disabled={pwdSaving}>
              {pwdSaving ? "Обновление…" : "Обновить пароль"}
            </Button>
          </div>
        </form>
      </div>
    </main>
  );
}

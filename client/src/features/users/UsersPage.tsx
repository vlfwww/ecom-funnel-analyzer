import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { toast } from "sonner";
import {
  CalendarDays,
  Mail,
  Phone,
  Search,
  Shield,
  ShieldCheck,
  ShoppingBag,
  UserRound,
  Users,
} from "lucide-react";
import { apiFetch, getStoredUser, type Role } from "../../shared/api";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  Select,
  SidePanel,
  Skeleton,
  StatusBadge,
} from "../../shared/ui";

type AdminUser = {
  id: number;
  login: string;
  role: Role;
  created_at: string;
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
  phone?: string | null;
  avatar_url?: string | null;
};

const ROLE_LABEL: Record<Role, string> = {
  client: "Покупатель",
  analyst: "Аналитик",
  admin: "Администратор",
};

const ROLE_META: Record<
  Role,
  { tone: "ok" | "warn" | "danger" | "info" | "muted"; Icon: typeof Users; hint: string }
> = {
  client: {
    tone: "muted",
    Icon: ShoppingBag,
    hint: "Доступ к магазину и оформлению заказов",
  },
  analyst: {
    tone: "info",
    Icon: Shield,
    hint: "Аналитика, тепловые карты и ИИ-помощник",
  },
  admin: {
    tone: "ok",
    Icon: ShieldCheck,
    hint: "Полный доступ к админ-панели",
  },
};

const ROLE_OPTIONS: Array<{ value: Role; label: string }> = [
  { value: "client", label: ROLE_LABEL.client },
  { value: "analyst", label: ROLE_LABEL.analyst },
  { value: "admin", label: ROLE_LABEL.admin },
];

const FILTERS = [
  { value: "", label: "Все" },
  ...ROLE_OPTIONS.map((r) => ({ value: r.value, label: r.label })),
];

function displayName(u: AdminUser) {
  const full = [u.first_name, u.last_name].filter(Boolean).join(" ").trim();
  return full || u.login;
}

function initials(u: AdminUser) {
  const a = (u.first_name || "").trim().charAt(0);
  const b = (u.last_name || "").trim().charAt(0);
  if (a || b) return `${a}${b}`.toUpperCase();
  return (u.login || "?").charAt(0).toUpperCase();
}

function avatarHue(id: number) {
  return (id * 47) % 360;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("ru-RU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function pluralUsers(n: number) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return "пользователь";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "пользователя";
  return "пользователей";
}

export function UsersPage() {
  const me = getStoredUser();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [q, setQ] = useState("");
  const [qDraft, setQDraft] = useState("");
  const [role, setRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<AdminUser | null>(null);
  const [nextRole, setNextRole] = useState<Role | "">("");
  const [pending, setPending] = useState<{ id: number; role: Role; name: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setQ(qDraft.trim()), 220);
    return () => clearTimeout(t);
  }, [qDraft]);

  async function load() {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (role) params.set("role", role);
    const res = await apiFetch(`/api/users?${params}`);
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users as AdminUser[]);
    }
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, [q, role]);

  useEffect(() => {
    if (!selected) return;
    const fresh = users.find((u) => u.id === selected.id);
    if (fresh) setSelected(fresh);
  }, [users, selected?.id]);

  const stats = useMemo(() => {
    const clients = users.filter((u) => u.role === "client").length;
    const analysts = users.filter((u) => u.role === "analyst").length;
    const admins = users.filter((u) => u.role === "admin").length;
    return { clients, analysts, admins, count: users.length };
  }, [users]);

  function open(user: AdminUser) {
    setSelected(user);
    setNextRole(user.role);
  }

  function closePanel() {
    setSelected(null);
    setNextRole("");
  }

  async function applyRole() {
    if (!pending) return;
    setSaving(true);
    const res = await apiFetch(`/api/users/${pending.id}`, {
      method: "PATCH",
      body: JSON.stringify({ role: pending.role }),
    });
    setSaving(false);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      toast.error(
        body.error === "cannot_change_own_role"
          ? "Нельзя сменить собственную роль"
          : "Не удалось сменить роль",
      );
      return;
    }
    toast.success("Роль обновлена", {
      description: `${pending.name} → ${ROLE_LABEL[pending.role]}`,
    });
    setPending(null);
    setNextRole(pending.role);
    await load();
  }

  const isSelf = selected != null && me?.id === selected.id;
  const roleDirty = selected != null && nextRole && nextRole !== selected.role;

  return (
    <div className="adm-page">
      <header className="adm-header">
        <div>
          <h1>Пользователи</h1>
          <p className="muted adm-lead">
            {loading
              ? "Загружаем аккаунты…"
              : `${stats.count} ${pluralUsers(stats.count)} в выборке`}
          </p>
        </div>
        {!loading ? (
          <div className="adm-kpis" aria-label="Сводка по ролям">
            <div className="adm-kpi">
              <span className="muted">Покупатели</span>
              <strong className="tabular">{stats.clients}</strong>
            </div>
            <div className="adm-kpi adm-kpi-info">
              <span className="muted">Аналитики</span>
              <strong className="tabular">{stats.analysts}</strong>
            </div>
            <div className="adm-kpi adm-kpi-ok">
              <span className="muted">Админы</span>
              <strong className="tabular">{stats.admins}</strong>
            </div>
          </div>
        ) : null}
      </header>

      <div className="adm-toolbar">
        <div className="adm-search">
          <Search size={16} aria-hidden />
          <input
            value={qDraft}
            onChange={(e) => setQDraft(e.target.value)}
            placeholder="Поиск по имени или e-mail"
            aria-label="Поиск пользователей"
          />
        </div>
        <div className="orders-filters" role="tablist" aria-label="Фильтр по роли">
          {FILTERS.map((f) => (
            <button
              key={f.value || "all"}
              type="button"
              role="tab"
              aria-selected={role === f.value}
              className={`orders-chip${role === f.value ? " is-active" : ""}`}
              onClick={() => setRole(f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="adm-users-list" aria-busy="true">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="adm-user-card is-skeleton">
              <Skeleton height={48} />
              <div className="adm-user-skel-meta">
                <Skeleton height={16} />
                <Skeleton height={12} />
              </div>
            </div>
          ))}
        </div>
      ) : !users.length ? (
        <div className="orders-empty">
          <div className="orders-empty-icon" aria-hidden>
            <Users size={28} />
          </div>
          <EmptyState
            title={q || role ? "Ничего не найдено" : "Пользователей пока нет"}
            text={
              q || role
                ? "Измените поиск или сбросьте фильтр"
                : "Когда появятся регистрации, они отобразятся здесь"
            }
          />
          {q || role ? (
            <div className="orders-empty-actions">
              <Button
                type="button"
                onClick={() => {
                  setQDraft("");
                  setQ("");
                  setRole("");
                }}
              >
                Сбросить
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="adm-users-list">
          {users.map((user, idx) => (
            <UserCard
              key={user.id}
              user={user}
              active={selected?.id === user.id}
              isSelf={me?.id === user.id}
              style={{ animationDelay: `${Math.min(idx, 12) * 30}ms` }}
              onOpen={() => open(user)}
            />
          ))}
        </div>
      )}

      {selected ? (
        <SidePanel title={displayName(selected)} onClose={closePanel}>
          <UserDetail
            user={selected}
            isSelf={isSelf}
            nextRole={nextRole}
            roleDirty={Boolean(roleDirty)}
            onNextRole={(v) => setNextRole(v)}
            onConfirm={() => {
              if (!nextRole || nextRole === selected.role) return;
              setPending({
                id: selected.id,
                role: nextRole,
                name: displayName(selected),
              });
            }}
          />
        </SidePanel>
      ) : null}

      {pending ? (
        <ConfirmDialog
          title="Сменить роль?"
          text={`${pending.name} получит роль «${ROLE_LABEL[pending.role]}»`}
          onCancel={() => setPending(null)}
          onConfirm={() => {
            if (!saving) void applyRole();
          }}
        />
      ) : null}
    </div>
  );
}

function UserCard({
  user,
  active,
  isSelf,
  onOpen,
  style,
}: {
  user: AdminUser;
  active: boolean;
  isSelf: boolean;
  onOpen: () => void;
  style?: CSSProperties;
}) {
  const meta = ROLE_META[user.role] || ROLE_META.client;
  const RoleIcon = meta.Icon;
  const hue = avatarHue(user.id);

  return (
    <article
      className={`adm-user-card${active ? " is-active" : ""}`}
      style={style}
    >
      <button type="button" className="adm-user-head" onClick={onOpen}>
        <span
          className="adm-user-avatar"
          style={
            user.avatar_url
              ? undefined
              : {
                  background: `linear-gradient(135deg,
                    hsl(${hue} 42% 42%),
                    hsl(${(hue + 40) % 360} 48% 32%))`,
                }
          }
          aria-hidden
        >
          {user.avatar_url ? (
            <img src={user.avatar_url} alt="" />
          ) : (
            initials(user)
          )}
        </span>

        <div className="adm-user-meta">
          <div className="adm-user-name-row">
            <strong className="adm-user-name">{displayName(user)}</strong>
            {isSelf ? <span className="adm-user-you">Вы</span> : null}
          </div>
          <span className="adm-user-login muted">
            <Mail size={13} aria-hidden />
            {user.email || user.login}
          </span>
        </div>

        <div className="adm-user-side">
          <StatusBadge status={meta.tone} label={ROLE_LABEL[user.role]} />
          <time className="muted" dateTime={user.created_at}>
            {formatDate(user.created_at)}
          </time>
        </div>

        <span className="adm-user-role-icon" aria-hidden>
          <RoleIcon size={16} />
        </span>
      </button>
    </article>
  );
}

function UserDetail({
  user,
  isSelf,
  nextRole,
  roleDirty,
  onNextRole,
  onConfirm,
}: {
  user: AdminUser;
  isSelf: boolean;
  nextRole: Role | "";
  roleDirty: boolean;
  onNextRole: (v: Role) => void;
  onConfirm: () => void;
}) {
  const meta = ROLE_META[user.role] || ROLE_META.client;
  const hue = avatarHue(user.id);
  const email = user.email || user.login;

  return (
    <div className="adm-user-detail">
      <div className="adm-user-detail-hero">
        <span
          className="adm-user-avatar is-lg"
          style={
            user.avatar_url
              ? undefined
              : {
                  background: `linear-gradient(135deg,
                    hsl(${hue} 42% 42%),
                    hsl(${(hue + 40) % 360} 48% 32%))`,
                }
          }
          aria-hidden
        >
          {user.avatar_url ? (
            <img src={user.avatar_url} alt="" />
          ) : (
            initials(user)
          )}
        </span>
        <div>
          <h3 className="adm-user-detail-name">{displayName(user)}</h3>
          <StatusBadge status={meta.tone} label={ROLE_LABEL[user.role]} />
          <p className="muted adm-user-detail-hint">{meta.hint}</p>
        </div>
      </div>

      <ul className="adm-user-facts">
        <li>
          <Mail size={15} aria-hidden />
          <div>
            <span className="muted">E-mail</span>
            <strong>{email}</strong>
          </div>
        </li>
        {user.phone ? (
          <li>
            <Phone size={15} aria-hidden />
            <div>
              <span className="muted">Телефон</span>
              <strong>{user.phone}</strong>
            </div>
          </li>
        ) : null}
        <li>
          <CalendarDays size={15} aria-hidden />
          <div>
            <span className="muted">Регистрация</span>
            <strong>{formatDateTime(user.created_at)}</strong>
          </div>
        </li>
        <li>
          <UserRound size={15} aria-hidden />
          <div>
            <span className="muted">ID</span>
            <strong className="tabular">#{user.id}</strong>
          </div>
        </li>
      </ul>

      <div className="adm-status-actions">
        <Field label="Роль">
          <Select
            value={nextRole || user.role}
            onChange={(v) => onNextRole(v as Role)}
            options={ROLE_OPTIONS}
            disabled={isSelf}
            aria-label="Роль пользователя"
          />
        </Field>
        {isSelf ? (
          <p className="muted adm-status-done">
            Собственную роль изменить нельзя
          </p>
        ) : (
          <Button
            type="button"
            variant="primary"
            disabled={!roleDirty}
            onClick={onConfirm}
          >
            Сохранить роль
          </Button>
        )}
      </div>
    </div>
  );
}

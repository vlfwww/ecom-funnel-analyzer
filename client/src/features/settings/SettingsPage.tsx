import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Field, Select } from "../../shared/ui";

export function SettingsPage({
  theme,
  setTheme,
}: {
  theme: "system" | "light" | "dark";
  setTheme: (t: "system" | "light" | "dark") => void;
}) {
  function onThemeChange(next: "system" | "light" | "dark") {
    setTheme(next);
    const labels = { system: "Системная", light: "Светлая", dark: "Тёмная" } as const;
    toast.success("Тема обновлена", { description: labels[next] });
  }

  return (
    <div>
      <h1>Настройки</h1>
      <p className="muted" style={{ marginBottom: 16 }}>
        Персональные данные и смена пароля — на странице{" "}
        <Link to="/admin-panel/profile">профиля</Link>.
      </p>
      <div className="panel">
        <h3>Тема оформления</h3>
        <Field label="Режим">
          <Select
            value={theme}
            onChange={(v) => onThemeChange(v as typeof theme)}
            options={[
              { value: "system", label: "Системная" },
              { value: "light", label: "Светлая" },
              { value: "dark", label: "Тёмная" },
            ]}
            aria-label="Тема оформления"
          />
        </Field>
      </div>
    </div>
  );
}

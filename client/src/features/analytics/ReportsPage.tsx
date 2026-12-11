import { useEffect, useState } from "react";
import { toast } from "sonner";
import { apiFetch } from "../../shared/api";
import { Button, EmptyState, Skeleton } from "../../shared/ui";

type Template = { id: string; title: string; description: string };
type ReportRow = { id: number; title: string; summary: string; created_at: string };

export function ReportsPage() {
  const [projectId, setProjectId] = useState<number | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [templateId, setTemplateId] = useState("kpi");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  async function load() {
    const [projects, tpl, list] = await Promise.all([
      apiFetch("/api/projects"),
      apiFetch("/api/reports/templates"),
      apiFetch("/api/reports"),
    ]);
    if (projects.ok) {
      const data = await projects.json();
      setProjectId(data.projects?.[0]?.id ?? null);
    }
    if (tpl.ok) {
      const data = await tpl.json();
      setTemplates(data.templates || []);
      if (data.templates?.[0]) setTemplateId((cur) => cur || data.templates[0].id);
    }
    if (list.ok) setReports((await list.json()).reports || []);
  }

  useEffect(() => {
    load()
      .catch(() => toast.error("Не удалось загрузить отчёты"))
      .finally(() => setLoading(false));
  }, []);

  async function createReport() {
    setBusy(true);
    try {
      const res = await apiFetch("/api/reports", {
        method: "POST",
        body: JSON.stringify({ template_id: templateId, project_id: projectId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error("Не удалось собрать отчёт");
      toast.success("Отчёт собран");
      setReports((rows) => [{ id: data.report.id, title: data.report.title, summary: data.report.summary, created_at: data.report.created_at }, ...rows]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Ошибка");
    } finally {
      setBusy(false);
    }
  }

  async function download(id: number) {
    const res = await apiFetch(`/api/reports/${id}/pdf`);
    if (!res.ok) {
      toast.error("PDF не собран");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `report-${id}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading) return <Skeleton height={240} />;

  return (
    <div className="ax">
      <header className="ax-hero">
        <div>
          <p className="ax-kicker">Отчёты</p>
          <h1>Библиотека отчётов</h1>
          <p className="muted ax-lead">
            Выберите шаблон: сводка, проблемные сессии или экономический эффект. Текст выводов и PDF собираются по текущим данным кабинета.
          </p>
        </div>
      </header>

      <section className="ax-card">
        <div className="ax-card-head"><h2>Конструктор</h2></div>
        <div className="ax-report-build">
          <div className="ax-presets" role="group" aria-label="Шаблон отчёта">
            {templates.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`ax-chip${templateId === t.id ? " is-active" : ""}`}
                onClick={() => setTemplateId(t.id)}
              >
                {t.title}
              </button>
            ))}
          </div>
          <p className="muted">{templates.find((t) => t.id === templateId)?.description}</p>
          <Button type="button" variant="primary" onClick={createReport} disabled={busy}>
            {busy ? "Собираю…" : "Собрать отчёт"}
          </Button>
        </div>
        {reports.length ? (
          <ul className="ax-alerts">
            {reports.map((r) => (
              <li key={r.id} className="ax-report-row">
                <div>
                  <strong>{r.title}</strong>
                  <p className="muted">{r.summary}</p>
                </div>
                <Button type="button" onClick={() => download(r.id)}>PDF</Button>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="Пока нет отчётов" text="Выберите шаблон и соберите первый" />
        )}
      </section>
    </div>
  );
}

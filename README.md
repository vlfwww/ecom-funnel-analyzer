# Ecom Funnel Analyzer

Программное средство оценки эффективности воронки оформления заказа на основе визуального анализа поведения пользователей (курсовой проект БГУИР).

## Архитектура (три узла)

| Узел | Каталог | Стек | Порт |
|------|---------|------|------|
| Клиентский | `/client` | React 19 + Vite | 5173 |
| Серверный | `/server` | Node.js **24** LTS + Express 5 + PostgreSQL | 5000 |
| Интеллектуальный | `/ml-service` | Node.js **22** LTS + `@tensorflow/tfjs-node` 4.22 | 5001 |

Версии Node у серверного и ML-узлов **разные намеренно**: `tfjs-node@4.22.0` некорректно работает на Node.js 24.

На Windows для сборки нативных биндингов `tfjs-node` нужны Python и Build Tools. Если биндинги недоступны, ml-service автоматически использует `@tensorflow/tfjs` (JS CPU backend) с тем же API и IO на диск — для курсовой это допустимо; в проде предпочтителен `tfjs-node`.

Общение между узлами — HTTPS/JSON (локально HTTP). При запуске процесса ml-service слушает только `127.0.0.1` и требует заголовок `X-Service-Key`. В Docker Compose этот порт на компьютер не публикуется: сервер ходит в контейнер `ml-service` по внутренней сети.

Паттерны ИИ: Model-as-a-Service, ScoringClient (Anti-Corruption Layer), Asynchronous Inference (`scoring_jobs`), Circuit Breaker + Fallback, Model Versioning, Edge Heuristics (Rage/Dead Click в трекере).

## Friction Score (индекс затруднений)

\[
FS = \min\{1;\ \omega_1 C_{rage} + \omega_2 C_{dead} + \omega_3 T_{idle}/T_{total}\}
\]

\(\omega_1=0{,}20,\ \omega_2=0{,}10,\ \omega_3=0{,}40\) (переменные `FRICTION_W1..W3`). В БД хранится \(0..1\), в UI — **0–100** (\(FS \times 100\)). Порог проблемной сессии: \(FS \ge 0{,}70\).

## Быстрый старт (Docker Compose)

Node.js на компьютер ставить не нужно. Нужны Docker Desktop и PowerShell.

В каталоге проекта (там, где лежит `docker-compose.yml`):

```powershell
Copy-Item .env.example .env
docker compose up --build -d
```

Магазин: http://localhost:8090 (и https://localhost:8443). Скоринг идёт через балансировщик `ml-service` на узлы `ml-cpu` и `ml-gpu`. Метрики Prometheus: http://127.0.0.1:9090.

Демо-пользователи (пароль `Password123!`): `client@demo.local`, `analyst@demo.local`, `admin@demo.local`.

Первая сборка образов занимает несколько минут. Обучение модели идет в контейнере `ml-cpu`; `ml-gpu` подхватывает те же файлы модели. Демонстрационные сессии при этом уже содержат вероятность отказа. Состояние: `docker compose ps`. Журналы: `docker compose logs -f ml-cpu`. Остановка без удаления данных: `docker compose stop`.

Состав: `postgres`, `server` (миграции и начальное наполнение при старте), `worker`, `ml-cpu`, `ml-gpu`, балансировщик `ml-service`, `ai-service`, `client` (nginx на портах 8090 и 8443), `prometheus`. Порты сервера, модели и помощника на хост не публикуются.

Тестовая база для интеграционных тестов на компьютере:

```powershell
docker compose --profile test up -d postgres-test
```

## Тесты

Из корня репозитория (Node.js **22**):

```powershell
npm install
$env:TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5433/efa_test"
npm run test:unit          # UT-01…UT-38
npm run test:integration   # IT-*
npm run test:ml            # MT-*
```

Нагрузка (k6):

```powershell
k6 run tests/load/collect.js
```

### OWASP ZAP

1. Поднимите сервер на HTTPS (обратный прокси) или укажите `http://127.0.0.1:5000`.
2. Baseline-скан:

```powershell
docker run --rm -t ghcr.io/zaproxy/zaproxy:stable zap-baseline.py -t http://host.docker.internal:5000 -r zap_report.html
```

Уязвимости High/Medium недопустимы (ST-01).

## Резервное копирование

```powershell
cd server
$env:DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5432/efa"
$env:BACKUP_PASSWORD="long-random-secret"
npm run backup
```

Архивы шифруются AES-256 (OpenSSL). WAL: включите `archive_mode` в PostgreSQL и копируйте сегменты в защищённое хранилище.

## Структура

```
/client      — React 19 (магазин + кабинет)
/server      — Express API, миграции, воркер
/ml-service  — tfjs-node, train/evaluate
/tracker     — сборка tracker.js ≤ 30 KiB gzip
/tests       — UT / IT / MT / E2E / LT / ST
```

## Результаты прогонов (заполнять из фактического вывода)

После `npm run test:unit` / `test:integration` / `test:ml` и `npm run evaluate` перенесите числа в записку. Пример (синтетический holdout, после `npm run train`):

| Метрика | Модель | FS baseline | Лог. регрессия |
|---------|--------|-------------|----------------|
| ROC-AUC | 0.8372 | 0.8031 | 0.5000 |
| Recall@0.5 | 0.9593 | 0.6098 | 1.0000 |
| Brier | 0.1154 | 0.2168 | 0.1800 |
| Inference p95 | 0.45 мс | — | — |

Модульные: **38/38**. Интеграционные (реестр в пакете + IT-01…08,16…20): **30/30**. MT в пакете: **6/6**.

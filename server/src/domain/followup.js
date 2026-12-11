/** Что сделать после успешного или резервного скоринга, не блокируя ответ модели. */
export function planFollowUp({ status, pAbandon, anomaly }) {
  const steps = [];
  if (anomaly?.anomalous) {
    steps.push({
      kind: 'anomaly',
      message: `Аномалия (${anomaly.reasons.join(', ')}). Вектор обрезан, оценка сохранена.`,
    });
  }
  if (status === 'critical' || (pAbandon != null && pAbandon > 0.75)) {
    steps.push({
      kind: 'review',
      message: 'Сессия поставлена в очередь разбора: высокий риск отказа.',
    });
  }
  if (status === 'fallback') {
    steps.push({
      kind: 'rescore',
      message: 'Модель недоступна. Сохранён индекс затруднений, повторный скоринг уже в очереди.',
    });
  }
  return steps;
}

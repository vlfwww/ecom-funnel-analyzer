/**
 * Загрузка TensorFlow.js: предпочитает @tensorflow/tfjs-node 4.22,
 * при отсутствии нативных биндингов — чистый JS backend (@tensorflow/tfjs).
 */
let tf;
let backend = 'tfjs';

try {
  tf = await import('@tensorflow/tfjs-node');
  backend = 'tfjs-node';
} catch {
  tf = await import('@tensorflow/tfjs');
  backend = 'tfjs';
  console.warn('[ml-service] @tensorflow/tfjs-node недоступен, используется CPU JS backend');
}

export { tf, backend };
export default tf;

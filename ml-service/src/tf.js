/**
 * Загрузка TensorFlow.js: предпочитает @tensorflow/tfjs-node 4.22,
 * при отсутствии нативных биндингов — чистый JS backend (@tensorflow/tfjs).
 */
let tf;
let backend = 'tfjs';
const deviceRequested = process.env.ML_DEVICE || 'cpu';

if (deviceRequested === 'gpu') {
  try {
    tf = await import('@tensorflow/tfjs-node-gpu');
    backend = 'tfjs-node-gpu';
  } catch {
    console.warn('[ml-service] GPU-бэкенд недоступен, инференс пойдёт на CPU');
  }
}

if (!tf) {
  try {
    tf = await import('@tensorflow/tfjs-node');
    backend = deviceRequested === 'gpu' ? 'cpu-fallback' : 'tfjs-node';
  } catch {
    tf = await import('@tensorflow/tfjs');
    backend = deviceRequested === 'gpu' ? 'cpu-fallback' : 'tfjs';
    console.warn('[ml-service] @tensorflow/tfjs-node недоступен, используется CPU JS backend');
  }
}

export { tf, backend, deviceRequested };
export default tf;

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import grpc from '@grpc/grpc-js';
import protoLoader from '@grpc/proto-loader';

const protoPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../proto/ml.proto');

export async function startGrpc({ port, host, scoreFeatures }) {
  const def = protoLoader.loadSync(protoPath, {
    keepCase: true,
    longs: String,
    defaults: true,
    oneofs: true,
  });
  const pkg = grpc.loadPackageDefinition(def).efa;
  const server = new grpc.Server();
  server.addService(pkg.ml.v1.Predictor.service, {
    Predict: async (call, callback) => {
      try {
        const features = call.request.features || {};
        const body = await scoreFeatures(features, call.request.model_version || 'active');
        callback(null, body);
      } catch (err) {
        const code = err.code === 'BAD_FEATURES' || err.code === 'UNKNOWN_VERSION'
          ? grpc.status.INVALID_ARGUMENT
          : grpc.status.INTERNAL;
        callback({ code, message: err.message });
      }
    },
  });

  const cert = process.env.CERT_FILE;
  const key = process.env.KEY_FILE;
  const creds = cert && key && fs.existsSync(cert) && fs.existsSync(key)
    ? grpc.ServerCredentials.createSsl(null, [{
      cert_chain: fs.readFileSync(cert),
      private_key: fs.readFileSync(key),
    }], false)
    : grpc.ServerCredentials.createInsecure();

  await new Promise((resolve, reject) => {
    server.bindAsync(`${host}:${port}`, creds, (err) => (err ? reject(err) : resolve()));
  });
  console.log(`ml-service gRPC on ${host}:${port}`);
  return server;
}

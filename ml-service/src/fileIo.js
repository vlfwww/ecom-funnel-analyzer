import fs from 'node:fs/promises';
import path from 'node:path';

/** IOHandler для сохранения/загрузки модели в каталог без tfjs-node */
export function fileSystem(dir) {
  return {
    async save(modelArtifacts) {
      await fs.mkdir(dir, { recursive: true });
      const weightsManifest = [{
        paths: ['./weights.bin'],
        weights: modelArtifacts.weightSpecs,
      }];
      const modelJson = {
        modelTopology: modelArtifacts.modelTopology,
        format: modelArtifacts.format,
        generatedBy: modelArtifacts.generatedBy,
        convertedBy: modelArtifacts.convertedBy,
        weightsManifest,
      };
      if (modelArtifacts.trainingConfig) {
        modelJson.trainingConfig = modelArtifacts.trainingConfig;
      }
      await fs.writeFile(path.join(dir, 'model.json'), JSON.stringify(modelJson));
      await fs.writeFile(path.join(dir, 'weights.bin'), Buffer.from(modelArtifacts.weightData));
      return {
        modelArtifactsInfo: {
          dateSaved: new Date(),
          modelTopologyType: 'JSON',
        },
      };
    },
    async load() {
      const modelJson = JSON.parse(await fs.readFile(path.join(dir, 'model.json'), 'utf8'));
      const weightData = await fs.readFile(path.join(dir, 'weights.bin'));
      const weightSpecs = modelJson.weightsManifest[0].weights;
      return {
        modelTopology: modelJson.modelTopology,
        weightSpecs,
        weightData: weightData.buffer.slice(
          weightData.byteOffset,
          weightData.byteOffset + weightData.byteLength,
        ),
        format: modelJson.format,
        generatedBy: modelJson.generatedBy,
        convertedBy: modelJson.convertedBy,
        trainingConfig: modelJson.trainingConfig,
      };
    },
  };
}

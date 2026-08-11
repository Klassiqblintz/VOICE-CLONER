import type { Tensor } from "./dsp.ts";
import { getOrt, type OrtTensorLike, type OrtSessionLike } from "./ort-loader.ts";

export class ONNXHTDemucs {
  readonly sources = ["drums", "bass", "other", "vocals"] as const;
  readonly audioChannels = 2;
  readonly samplerate = 44100;
  readonly segment = 7.8;
  private session!: OrtSessionLike;
  private inputNames!: string[];
  private outputNames!: string[];

  private constructor() {}

  static async init(modelWeights: ArrayBuffer): Promise<ONNXHTDemucs> {
    const ort = await getOrt();
    const instance = new ONNXHTDemucs();
    let session: OrtSessionLike;
    try {
      session = await ort.InferenceSession.create(modelWeights, {
        executionProviders: ["webgpu", "wasm"],
      });
    } catch {
      session = await ort.InferenceSession.create(modelWeights, {
        executionProviders: ["wasm"],
      });
    }
    instance.session = session;
    instance.inputNames = session.inputNames;
    instance.outputNames = session.outputNames;
    return instance;
  }

  validLength(length: number): number {
    const trainingLength = Math.floor(this.segment * this.samplerate);
    if (trainingLength < length) {
      throw new Error(
        `Given length ${length} is longer than training length ${trainingLength}`
      );
    }
    return trainingLength;
  }

  async forward(
    mix: Tensor,
    magspec: Tensor
  ): Promise<{ outX: Tensor; outXt: Tensor }> {
    const ort = await getOrt();
    const mixTensor = new ort.Tensor("float32", mix.data, [...mix.shape]);
    const magspecTensor = new ort.Tensor("float32", magspec.data, [...magspec.shape]);

    const feeds: Record<string, OrtTensorLike> = {};
    feeds[this.inputNames[0]] = mixTensor;
    feeds[this.inputNames[1]] = magspecTensor;

    const results = await this.session.run(feeds);

    const outX = results[this.outputNames[0]];
    const outXt = results[this.outputNames[1]];

    return {
      outX: { data: outX.data, shape: [...outX.dims] },
      outXt: { data: outXt.data, shape: [...outXt.dims] },
    };
  }
}

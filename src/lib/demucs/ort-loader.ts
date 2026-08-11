export interface OrtTensorLike {
  data: Float32Array;
  dims: number[];
}

export interface OrtSessionLike {
  inputNames: string[];
  outputNames: string[];
  run(feeds: Record<string, OrtTensorLike>): Promise<Record<string, OrtTensorLike>>;
}

export interface OrtNamespace {
  env: { wasm: { wasmPaths?: string; numThreads?: number } };
  InferenceSession: {
    create(
      model: ArrayBuffer,
      options?: { executionProviders?: string[] }
    ): Promise<OrtSessionLike>;
  };
  Tensor: new (type: string, data: Float32Array, shape: number[]) => OrtTensorLike;
}

declare global {
  interface Window {
    ort?: OrtNamespace;
  }
  var ort: OrtNamespace | undefined;
}

const ORT_VERSION = "1.23.0";
export const ORT_CDN = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist`;

let ortPromise: Promise<OrtNamespace> | null = null;

function configureOrt() {
  const ort = globalThis.ort;
  if (ort) ort.env.wasm.wasmPaths = `${ORT_CDN}/`;
}

export function getOrt(): Promise<OrtNamespace> {
  if (!ortPromise) {
    ortPromise = new Promise<OrtNamespace>((resolve, reject) => {
      if (globalThis.ort) {
        configureOrt();
        resolve(globalThis.ort);
        return;
      }
      const script = document.createElement("script");
      script.src = `${ORT_CDN}/ort.bundle.min.js`;
      script.onload = () => {
        if (!globalThis.ort) {
          reject(new Error("AI engine failed to initialize"));
          return;
        }
        configureOrt();
        resolve(globalThis.ort);
      };
      script.onerror = () =>
        reject(new Error("Could not download the AI engine — check your connection"));
      document.head.appendChild(script);
    });
  }
  return ortPromise;
}

declare module "qr-kit" {
  export type EccLevel = "L" | "M";

  export interface QRModel {
    readonly version: number;
    readonly size: number;
    readonly modules: Uint8Array;
    readonly functionMask: Uint8Array;
    readonly eccLevel: EccLevel;
  }

  export class QrInputTooLongError extends Error {
    readonly name: "QrInputTooLongError";
    readonly byteLength: number;
    readonly maxBytes: number;
    readonly maxVersion: number;
    readonly eccLevel: EccLevel;
  }

  export interface MakeQrOptions {
    eccLevel?: EccLevel;
    maxVersion?: number;
  }

  export function makeQr(text: string, opts?: MakeQrOptions): QRModel;

  export interface MakeQrSvgStringOptions {
    size?: number;
    margin?: number;
    fg?: string;
    bg?: string;
    title?: string;
    rounded?: boolean;
  }

  export function makeQrSvgString(model: QRModel, opts?: MakeQrSvgStringOptions): string;

  export interface QrLogoSvgOptions {
    size?: number;
    margin?: number;
    fg?: string;
    fnFg?: string;
    bg?: string;
    maxCoverage?: number;
    logoPadding?: number;
    logoBg?: string;
    logoRadius?: number;
    title?: string;
  }

  export function makeQrWithLogoSvg(model: QRModel, logoDataUrl: string, opts?: QrLogoSvgOptions): string;
}
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  FileDown,
  FileImage,
  FileText,
  ImagePlus,
  QrCode,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/store/toast";
import { cn } from "@/lib/utils";
import {
  ECC_OPTIONS,
  buildQrSvg,
  downloadBlob,
  downloadSvg,
  getQrInfo,
  isInputTooLong,
  svgToJpegBlob,
  svgToPdfBlob,
  svgToPngBlob,
  type EccLevel,
  type QrStyle,
} from "@/lib/qr-studio-engine";

const DEFAULT_VALUE = "https://klassiq-klones.vercel.app";

export function QrStudio() {
  const [value, setValue] = useState(DEFAULT_VALUE);
  const [ecc, setEcc] = useState<EccLevel>("M");
  const [size, setSize] = useState(300);
  const [margin, setMargin] = useState(16);
  const [fg, setFg] = useState("#000000");
  const [bg, setBg] = useState("#ffffff");
  const [rounded, setRounded] = useState(false);
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [logoPadding, setLogoPadding] = useState(4);
  const [busy, setBusy] = useState<string | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const style: QrStyle = useMemo(
    () => ({ size, margin, fg, bg, rounded, logoDataUrl: logoDataUrl ?? undefined, logoPadding }),
    [size, margin, fg, bg, rounded, logoDataUrl, logoPadding]
  );

  const { svg, error } = useMemo(() => {
    if (!value.trim()) return { svg: null, error: null };
    try {
      return { svg: buildQrSvg(value.trim(), style, ecc), error: null };
    } catch (err) {
      if (isInputTooLong(err)) {
        return {
          svg: null,
          error: `Input is too long — it needs ${err.byteLength} bytes but the QR can only hold ${err.maxBytes}. Shorten the text.`,
        };
      }
      return { svg: null, error: err instanceof Error ? err.message : "Failed to generate QR code" };
    }
  }, [value, style, ecc]);

  useEffect(() => {
    const el = previewRef.current;
    if (!el) return;
    if (svg) {
      el.innerHTML = svg;
    } else {
      el.innerHTML = "";
    }
  }, [svg]);

  const handleLogo = useCallback((file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast("Please choose an image file", "error");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast("Logo must be under 2MB", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setLogoDataUrl(String(reader.result));
    reader.onerror = () => toast("Failed to read logo", "error");
    reader.readAsDataURL(file);
  }, []);

  const runExport = useCallback(
    async (kind: "png" | "jpeg" | "svg" | "pdf") => {
      if (!svg) return;
      const slug = (value.trim().replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "") || "qr-code").slice(0, 40);
      try {
        setBusy(kind);
        if (kind === "svg") {
          downloadSvg(svg, `${slug}.svg`);
        } else if (kind === "png") {
          const blob = await svgToPngBlob(svg, 4);
          downloadBlob(blob, `${slug}.png`);
        } else if (kind === "jpeg") {
          const blob = await svgToJpegBlob(svg, 4, 0.92);
          downloadBlob(blob, `${slug}.jpg`);
        } else {
          const blob = await svgToPdfBlob(svg, slug, value.trim());
          downloadBlob(blob, `${slug}.pdf`);
        }
        toast(`${kind.toUpperCase()} downloaded`, "success");
      } catch (err) {
        toast(err instanceof Error ? err.message : "Export failed", "error");
      } finally {
        setBusy(null);
      }
    },
    [svg, value]
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_1fr]">
      <div className="glass-card rounded-2xl p-5 space-y-5">
        <div className="space-y-2">
          <Label htmlFor="qr-value">Text or URL</Label>
          <Input
            id="qr-value"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="https://example.com or any text"
          />
          <p className="text-xs text-muted-foreground">
            {value.trim()
              ? (() => {
                  try {
                    const info = getQrInfo(value.trim(), ecc);
                    return `${info.bytes} bytes — QR v${info.version} (${info.size}×${info.size} modules)`;
                  } catch {
                    return `${new TextEncoder().encode(value.trim()).length} bytes`;
                  }
                })()
              : "Type something to generate"}
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="qr-ecc">Error correction</Label>
          <Select id="qr-ecc" value={ecc} onChange={(e) => setEcc(e.target.value as EccLevel)}>
            {ECC_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.value} — {o.label} ({o.hint})
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Size</Label>
            <span className="text-xs text-muted-foreground tabular-nums">{size}px</span>
          </div>
          <Slider min={128} max={1024} step={32} value={size} onValueChange={setSize} />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Quiet zone</Label>
            <span className="text-xs text-muted-foreground tabular-nums">{margin}px</span>
          </div>
          <Slider min={0} max={64} step={4} value={margin} onValueChange={setMargin} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Foreground</Label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={fg}
                onChange={(e) => setFg(e.target.value)}
                className="h-9 w-12 cursor-pointer rounded-lg border border-border bg-card p-1"
                aria-label="Foreground color"
              />
              <span className="font-mono text-xs text-muted-foreground">{fg}</span>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Background</Label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={bg}
                onChange={(e) => setBg(e.target.value)}
                className="h-9 w-12 cursor-pointer rounded-lg border border-border bg-card p-1"
                aria-label="Background color"
              />
              <span className="font-mono text-xs text-muted-foreground">{bg}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <Label>Rounded modules</Label>
          <Switch checked={rounded} onCheckedChange={setRounded} />
        </div>

        <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-3">
          <Label>Logo overlay</Label>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => logoInputRef.current?.click()}
            >
              <ImagePlus className="h-4 w-4" />
              {logoDataUrl ? "Replace logo" : "Upload logo"}
            </Button>
            {logoDataUrl && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setLogoDataUrl(null)}>
                <X className="h-4 w-4" />
                Remove
              </Button>
            )}
            <input
              ref={logoInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleLogo(e.target.files?.[0])}
            />
          </div>
          {logoDataUrl && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Logo padding</span>
                <span className="text-xs text-muted-foreground tabular-nums">{logoPadding}px</span>
              </div>
              <Slider min={0} max={16} step={1} value={logoPadding} onValueChange={setLogoPadding} />
              <p className="text-xs text-muted-foreground">
                Use Medium error correction for best scanning with a logo.
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col items-center gap-6">
        <div
          className={cn(
            "glass-card flex min-h-[320px] w-full max-w-xl items-center justify-center rounded-2xl p-6"
          )}
        >
          {svg ? (
            <div
              ref={previewRef}
              className="qr-preview"
              style={{ width: "100%", maxWidth: Math.min(size, 420), aspectRatio: "1 / 1" }}
            />
          ) : (
            <div className="flex flex-col items-center gap-2 text-muted-foreground">
              <QrCode className="h-10 w-10" />
              <p className="text-sm">{error ?? "Enter text to generate a QR code"}</p>
            </div>
          )}
        </div>

        {error && (
          <p className="max-w-xl rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-center text-sm text-destructive">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button type="button" onClick={() => runExport("png")} loading={busy === "png"} disabled={!svg}>
            <FileImage className="h-4 w-4" />
            PNG
          </Button>
          <Button type="button" variant="secondary" onClick={() => runExport("jpeg")} loading={busy === "jpeg"} disabled={!svg}>
            <Download className="h-4 w-4" />
            JPEG
          </Button>
          <Button type="button" variant="secondary" onClick={() => runExport("svg")} loading={busy === "svg"} disabled={!svg}>
            <FileText className="h-4 w-4" />
            SVG
          </Button>
          <Button type="button" variant="secondary" onClick={() => runExport("pdf")} loading={busy === "pdf"} disabled={!svg}>
            <FileDown className="h-4 w-4" />
            PDF (A4)
          </Button>
        </div>
        <p className="text-center text-xs text-muted-foreground">
          Everything runs in your browser — nothing is uploaded. PNG/JPEG export at 4× resolution.
        </p>
      </div>
    </div>
  );
}
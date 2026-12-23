"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  FileDown,
  FileImage,
  FileText,
  Image as ImageIcon,
  Palette,
  QrCode,
  Ruler,
  ShieldCheck,
  Type,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/store/toast";
import { FileUpload } from "@/components/file-upload";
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
import "./qr-studio.css";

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

  const handleLogoUpload = useCallback((files: File[]) => {
    const file = files[0];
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

  const exportButtons: Array<{
    kind: "png" | "jpeg" | "svg" | "pdf";
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    variant?: "default" | "secondary";
  }> = [
    { kind: "png", label: "PNG", icon: FileImage },
    { kind: "jpeg", label: "JPEG", icon: Download, variant: "secondary" },
    { kind: "svg", label: "SVG", icon: FileText, variant: "secondary" },
    { kind: "pdf", label: "PDF (A4)", icon: FileDown, variant: "secondary" },
  ];

  return (
    <div className="qr-studio-root">
      <div className="qr-studio-layout">
        {/* Controls column */}
        <div className="qr-studio-panel space-y-4">
          {/* Content section */}
          <div className="qr-studio-section">
            <div className="qr-studio-section-header">
              <Type className="h-3.5 w-3.5" />
              Content
            </div>
            <div className="qr-studio-section-body">
              <div className="qr-studio-control-group">
                <Label htmlFor="qr-value" className="qr-studio-control-label">
                  Text or URL
                </Label>
                <Input
                  id="qr-value"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder="https://example.com or any text"
                />
                <p className="qr-studio-info-text mt-2">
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

              <div className="qr-studio-control-group">
                <Label htmlFor="qr-ecc" className="qr-studio-control-label">
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-secondary" />
                    Error correction
                  </span>
                </Label>
                <Select id="qr-ecc" value={ecc} onChange={(e) => setEcc(e.target.value as EccLevel)}>
                  {ECC_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.value} — {o.label} ({o.hint})
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </div>

          {/* Dimensions section */}
          <div className="qr-studio-section">
            <div className="qr-studio-section-header">
              <Ruler className="h-3.5 w-3.5" />
              Dimensions
            </div>
            <div className="qr-studio-section-body">
              <div className="qr-studio-control-group">
                <div className="qr-studio-control-label">
                  <Label>Size</Label>
                  <span className="qr-studio-value-text">{size}px</span>
                </div>
                <Slider min={128} max={1024} step={32} value={size} onValueChange={setSize} />
              </div>
              <div className="qr-studio-control-group">
                <div className="qr-studio-control-label">
                  <Label>Quiet zone</Label>
                  <span className="qr-studio-value-text">{margin}px</span>
                </div>
                <Slider min={0} max={64} step={4} value={margin} onValueChange={setMargin} />
              </div>
              <div className="flex items-center justify-between">
                <Label>Rounded modules</Label>
                <Switch checked={rounded} onCheckedChange={setRounded} />
              </div>
            </div>
          </div>

          {/* Colors section */}
          <div className="qr-studio-section">
            <div className="qr-studio-section-header">
              <Palette className="h-3.5 w-3.5" />
              Colors
            </div>
            <div className="qr-studio-section-body">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="qr-studio-control-label">Foreground</Label>
                  <div className="flex items-center gap-2">
                    <div className="qr-studio-swatch" style={{ background: fg }}>
                      <input
                        type="color"
                        value={fg}
                        onChange={(e) => setFg(e.target.value)}
                        aria-label="Foreground color"
                      />
                    </div>
                    <span className="qr-studio-hex">{fg}</span>
                  </div>
                </div>
                <div>
                  <Label className="qr-studio-control-label">Background</Label>
                  <div className="flex items-center gap-2">
                    <div className="qr-studio-swatch" style={{ background: bg }}>
                      <input
                        type="color"
                        value={bg}
                        onChange={(e) => setBg(e.target.value)}
                        aria-label="Background color"
                      />
                    </div>
                    <span className="qr-studio-hex">{bg}</span>
                  </div>
                  <p className="qr-studio-info-text mt-2">Use lighter backgrounds for better scanning.</p>
                </div>
              </div>
            </div>
          </div>

          {/* Logo section */}
          <div className="qr-studio-section">
            <div className="qr-studio-section-header">
              <ImageIcon className="h-3.5 w-3.5" />
              Logo overlay
            </div>
            <div className="qr-studio-section-body">
              <FileUpload
                accept="image/*"
                capture={false}
                onFiles={handleLogoUpload}
                maxSize={2 * 1024 * 1024}
                maxFiles={1}
                showPreview={false}
                label="Upload logo"
                description="Max 2MB. PNG, JPG, WebP supported."
                onClear={() => setLogoDataUrl(null)}
              />
              {logoDataUrl && (
                <div className="qr-studio-control-group mt-3">
                  <div className="qr-studio-control-label">
                    <span className="qr-studio-info-text">Logo padding</span>
                    <span className="qr-studio-value-text">{logoPadding}px</span>
                  </div>
                  <Slider min={0} max={16} step={1} value={logoPadding} onValueChange={setLogoPadding} />
                  <p className="qr-studio-info-text mt-2">
                    Use Medium error correction for best scanning with a logo.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Preview column */}
        <div className="qr-studio-preview-panel">
          {svg ? (
            <div
              ref={previewRef}
              className="qr-preview qr-studio-preview-surface"
              style={{ maxWidth: Math.min(size, 420) }}
            />
          ) : (
            <div className="qr-studio-preview-surface qr-studio-preview-empty">
              <QrCode className="h-10 w-10" />
              <p className="text-sm">{error ?? "Enter text to generate a QR code"}</p>
            </div>
          )}

          {error && <p className="qr-studio-error-banner">{error}</p>}

          <div className="qr-studio-export-row">
            {exportButtons.map(({ kind, label, icon: Icon, variant }) => (
              <Button
                key={kind}
                type="button"
                variant={variant}
                onClick={() => runExport(kind)}
                loading={busy === kind}
                disabled={!svg}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Button>
            ))}
          </div>

          <div className="qr-studio-badge">
            <ShieldCheck className="h-3.5 w-3.5" />
            100% client-side — nothing uploaded
          </div>
        </div>
      </div>

      <p className="qr-studio-disclaimer">
        Everything runs in your browser — nothing is uploaded. PNG/JPEG export at 4× resolution.
      </p>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Upload, X, Image, Video, Music, FileIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface FileUploadProps {
  accept?: string;
  capture?: "environment" | "user" | boolean;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  maxSize?: number;
  maxFiles?: number;
  className?: string;
  label?: string;
  description?: string;
  showPreview?: boolean;
  onClear?: () => void;
}

export function FileUpload({
  accept = "*/*",
  capture = undefined,
  multiple = false,
  onFiles,
  maxSize = 500 * 1024 * 1024,
  maxFiles = 10,
  className = "",
  label = "Drop files here or click to browse",
  description = "",
  showPreview = true,
  onClear,
}: FileUploadProps) {
  const [dragging, setDragging] = useState(false);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [fileTypes, setFileTypes] = useState<string[]>([]);
  const dragDepth = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const [mounted, setMounted] = useState(false);
  const uid = useId();

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 0);
    return () => clearTimeout(t);
  }, []);

  const clearPreviews = useCallback(() => {
    previewUrls.forEach((url) => URL.revokeObjectURL(url));
    setPreviewUrls([]);
    setFileTypes([]);
  }, [previewUrls]);

  const handleFiles = useCallback(
    (fileList: FileList | File[] | null) => {
      if (!fileList) return;
      const files = Array.from(fileList).filter((f) => {
        if (accept !== "*/*" && !f.type.match(accept.replace("*", ".*").replace(/\?/g, "\\?"))) {
          return false;
        }
        if (f.size > maxSize) {
          return false;
        }
        return true;
      });

      if (files.length === 0) return;

      const limitedFiles = files.slice(0, maxFiles);
      clearPreviews();
      const urls = limitedFiles.map((f) => URL.createObjectURL(f));
      setPreviewUrls(urls);
      setFileTypes(limitedFiles.map((f) => f.type));
      onFiles(limitedFiles);
    },
    [accept, maxSize, maxFiles, onFiles, clearPreviews]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      handleFiles(e.dataTransfer.files);
    },
    [handleFiles]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(true);
  }, []);

  const handleDragLeave = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
    },
    []
  );

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(true);
  }, []);

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      handleFiles(e.target.files);
      if (e.target) e.target.value = "";
    },
    [handleFiles]
  );

  const clear = useCallback(() => {
    clearPreviews();
    if (inputRef.current) inputRef.current.value = "";
    onClear?.();
  }, [clearPreviews, onClear]);

  const getFileIcon = (type: string) => {
    if (type.startsWith("image/")) return <Image className="h-5 w-5" />;
    if (type.startsWith("video/")) return <Video className="h-5 w-5" />;
    if (type.startsWith("audio/")) return <Music className="h-5 w-5" />;
    return <FileIcon className="h-5 w-5" />;
  };

  if (!mounted) return null;

  return (
    <div className={cn("relative", className)}>
      <label
        htmlFor={uid}
        className={cn(
          "flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed transition-all",
          "bg-muted/40 px-4 py-8 text-center cursor-pointer",
          dragging ? "border-accent bg-accent/5" : "border-border hover:border-muted-foreground/50"
        )}
      >
        <input
          ref={inputRef}
          id={uid}
          type="file"
          accept={accept}
          capture={capture}
          multiple={multiple}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          onChange={handleInputChange}
          tabIndex={0}
          aria-label="Upload files"
        />
        <div className="flex flex-col items-center gap-2 pointer-events-none">
          <div className="flex items-center justify-center gap-2">
            <Upload className={cn("h-8 w-8", dragging ? "text-accent" : "text-muted-foreground")} />
          </div>
          <p className="text-sm font-medium text-foreground">{label}</p>
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>
      </label>

      {showPreview && previewUrls.length > 0 && (
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
          {previewUrls.map((url, index) => (
            <div
              key={index}
              className="relative aspect-square rounded-lg border border-border overflow-hidden bg-muted"
            >
              <div className="absolute inset-0 flex items-center justify-center">
                {(() => {
                  const fileType = fileTypes[index];
                  if (fileType?.startsWith("video/")) return <Video className="h-8 w-8 text-muted-foreground" />;
                  if (fileType?.startsWith("audio/")) return <Music className="h-8 w-8 text-muted-foreground" />;
                  if (fileType?.startsWith("image/")) return <Image className="h-8 w-8 text-muted-foreground" />;
                  return <FileIcon className="h-8 w-8 text-muted-foreground" />;
                })()}
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const newUrls = previewUrls.filter((_, i) => i !== index);
                  setPreviewUrls(newUrls);
                  setFileTypes(fileTypes.filter((_, i) => i !== index));
                  // Note: can't easily remove from FileList, so this is UI only
                }}
                className="absolute top-1 right-1 p-1 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors"
                aria-label="Remove file"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {previewUrls.length > 0 && (
        <div className="mt-3 flex justify-center">
          <button
            type="button"
            onClick={clear}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-destructive transition-colors"
          >
            <X className="h-4 w-4" />
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}
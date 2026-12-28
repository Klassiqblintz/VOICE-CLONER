import { execFile } from "child_process";
import path from "path";
import os from "os";
import fs from "fs";

export interface FormatInfo {
  format_id: string;
  itag?: number;
  resolution?: string;
  fps?: number;
  ext: string;
  approxFileSize?: number;
  note?: string;
}

export interface ExtractResult {
  formats: FormatInfo[];
  title?: string;
  thumbnail?: string;
  error?: string;
}

/**
 * Runs yt-dlp via a temporary Python script and returns the JSON result.
 * The script uses `yt_dlp.YoutubeDL` with `quiet=True` and `skip_download=True`.
 */
export async function extractFormats(url: string, platform: string): Promise<ExtractResult> {
  const scriptPath = path.join(os.tmpdir(), `yt_dlp_${Date.now()}.py`);
  const scriptContent = [
    "import sys, json",
    "try:",
    "    import yt_dlp",
    "except ImportError:",
    "    print(json.dumps({\"error\": \"yt_dlp not available\"}))",
    "    sys.exit(0)",
    "try:",
    '    ydl = yt_dlp.YoutubeDL({ "quiet": True, "skip_download": True })',
    "    info = ydl.extract_info(sys.argv[1], download=False)",
    "    formats = []",
    "    for f in info.get(\"formats\", []):",
    "        res = f.get(\"format_note\") or f.get(\"resolution\")",
    "        if not res: continue",
    "        format_id = f.get(\"format_id\", \"\")",
    "        itag = f.get(\"itag\", 0)",
    "        ext = f.get(\"ext\", \"unknown\")",
    "        note = f.get(\"format_note\")",
    "        approx = f.get(\"filesize_approx\")",
    "        fmts = {",
    "            \"format_id\": format_id,",
    "            \"itag\": itag,",
    "            \"resolution\": str(res),",
    "            \"fps\": f.get(\"fps\"),",
    "            \"ext\": ext,",
    "            \"approxFileSize\": approx,",
    "            \"note\": note,",
    "        }",
    "        formats.append(fmts)",
    "    result = {",
    "        \"formats\": formats,",
    "        \"title\": info.get(\"title\"),",
    "        \"thumbnail\": info.get(\"thumbnail\"),",
    "    }",
    "    print(json.dumps(result))",
    "except Exception as e:",
    "    print(json.dumps({\"error\": str(e)}))",
  ].join("\n");

  fs.writeFileSync(scriptPath, scriptContent, { encoding: "utf8" });

  return new Promise((resolve) => {
    execFile("python3", [scriptPath, url], { maxBuffer: 10 * 1024 * 1024 }, (err, out, stderr) => {
      // Clean up temp script
      try {
        fs.unlinkSync(scriptPath);
      } catch {}

      if (err) {
        console.error("[yt-dlp-extractor] exec error:", err);
        resolve({ formats: [], title: undefined, thumbnail: undefined, error: "extractor_exec_error" });
        return;
      }

      try {
        const data = JSON.parse(out?.trim() ?? "{}");
        if (data.error) {
          console.error("[yt-dlp-extractor] yt-dlp error:", data.error);
          resolve({ formats: [], title: undefined, thumbnail: undefined, error: data.error });
          return;
        }
        resolve({
          formats: data.formats ?? [],
          title: data.title,
          thumbnail: data.thumbnail,
        });
      } catch {
        resolve({ formats: [], title: undefined, thumbnail: undefined, error: "parse_error" });
      }
    });
  });
}

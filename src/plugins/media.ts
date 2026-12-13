import type { Extraction } from "../extraction.ts";
import type { PluginFactory, PluginOptions } from "../plugin.ts";
import { pageBaseUrl, webUrl } from "../utils.ts";

type MediaOptions = PluginOptions & { fetchCaptions?: boolean };

async function readWebVtt(url: string): Promise<string | undefined> {
  try {
    const response = await fetch(url, { credentials: "omit" });
    if (!response.ok) return;
    const text = await response.text();
    if (/^WEBVTT(?:[ \t\r\n]|$)/.test(text)) return text;
  } catch {
    // Keep the track metadata when its caption file is inaccessible.
  }
}

export const media: PluginFactory<MediaOptions> = ({
  name = "media",
  fetchCaptions = false,
} = {}) => ({
  name,
  async execute({ document, url }) {
    const base = pageBaseUrl(document, url);
    const results: Extraction[] = [];
    const seen = new Set<string>();
    const captions = new Map<string, string | undefined>();

    for (const element of document.querySelectorAll<HTMLMediaElement>(
      "video, audio",
    )) {
      const kind = element.localName === "video" ? "video-url" : "audio-url";
      const sources: { src: string | null; mimetype?: string }[] = [
        ...Array.from(
          element.querySelectorAll(":scope > source[src]"),
          (source) => ({
            src: source.getAttribute("src"),
            mimetype: source.getAttribute("type")?.trim(),
          }),
        ),
        { src: element.getAttribute("src") },
        { src: element.currentSrc },
      ];
      for (const { src, mimetype } of sources) {
        const content = webUrl(src, base);
        if (!content) continue;
        const key = `${kind}:${content.href}`;
        if (seen.has(key)) continue;
        seen.add(key);
        results.push({ kind, content, ...(mimetype && { mimetype }) });
      }

      for (const track of element.querySelectorAll(":scope > track[src]")) {
        const kind =
          track.getAttribute("kind")?.trim().toLowerCase() ?? "subtitles";
        if (kind !== "captions" && kind !== "subtitles") continue;
        const src = webUrl(track.getAttribute("src"), base)?.href;
        if (!src) continue;
        if (fetchCaptions && !captions.has(src))
          captions.set(src, await readWebVtt(src));

        const language = track.getAttribute("srclang")?.trim();
        const label = track.getAttribute("label")?.trim();
        const text = captions.get(src);
        results.push({
          kind: "data",
          content: {
            url: src,
            kind,
            ...(language && { language }),
            ...(label && { label }),
            default: track.hasAttribute("default"),
            ...(text !== undefined && { text }),
          },
        });
      }
    }

    return results;
  },
});

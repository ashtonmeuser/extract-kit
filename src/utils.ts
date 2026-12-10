import sanitizeHtmlLib from "sanitize-html";

export function sanitizeHtml(
  html: string | null | undefined,
): string | undefined {
  if (!html) return;
  const sanitized = sanitizeHtmlLib(html, {
    allowedTags: [...sanitizeHtmlLib.defaults.allowedTags, "img", "picture"],
    allowedAttributes: {
      a: ["href", "name"],
      img: ["src", "srcset", "alt", "title"],
    },
  });
  // The sanitizer emits bare <pre> tags. Preserve their entire sanitized
  // subtree, including whitespace inside nested code and inline elements.
  let preDepth = 0;
  const content = sanitized.split(/(<\/?pre>)/).map((part) => {
    if (part === "<pre>") preDepth++;
    else if (part === "</pre>") preDepth--;
    else if (!preDepth) return compactHtml(part);
    return part;
  });
  return content.join("").trim() || undefined;
}

function compactHtml(content: string) {
  // Removing empty children can leave their parent empty too.
  let previous;
  do {
    previous = content;
    content = content.replaceAll(/<(\w+)>\s*<\/\1>/g, " ");
  } while (content !== previous);
  return content.replace(/\s+/g, " ");
}

export function sanitizeUrl(
  url: string | undefined,
  base?: string | URL | undefined,
): URL | undefined {
  if (!url?.trim()) return;
  try {
    return new URL(url, base);
  } catch {
    return;
  }
}

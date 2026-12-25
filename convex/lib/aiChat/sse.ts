/**
 * Incremental reader for Server-Sent Events. Network chunks end anywhere (inside
 * a line, a JSON string or a UTF-8 character), so nothing is handed over until
 * its line is complete. Every API used here sends one JSON object per `data:`
 * line, so lines are delivered one by one instead of waiting for the blank line.
 */

export interface SseParser {
  push: (chunk: string) => void;
  /** Delivers a last line that arrived without a line break. */
  end: () => void;
}

export function createSseParser(onData: (data: string) => void): SseParser {
  let buffer = "";
  const line = (raw: string) => {
    const text = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
    // Comments (": OPENROUTER PROCESSING") and event/id fields carry nothing we use
    if (!text.startsWith("data:")) return;
    const data = text.slice(5).trim();
    if (data && data !== "[DONE]") onData(data);
  };
  return {
    push(chunk) {
      buffer += chunk;
      let at = buffer.indexOf("\n");
      while (at >= 0) {
        const complete = buffer.slice(0, at);
        buffer = buffer.slice(at + 1);
        line(complete);
        at = buffer.indexOf("\n");
      }
    },
    end() {
      if (buffer) line(buffer);
      buffer = "";
    },
  };
}

/**
 * Reads a response body to the end. `guard` wraps each read so the caller can
 * impose its own time limits even where aborting a fetch does not stop the read.
 */
export async function readSse(
  body: ReadableStream<Uint8Array>,
  onData: (data: string) => void,
  guard: <T>(read: Promise<T>) => Promise<T> = (read) => read,
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const parser = createSseParser(onData);
  try {
    for (;;) {
      const { done, value } = await guard(reader.read());
      if (done) break;
      parser.push(decoder.decode(value, { stream: true }));
    }
    parser.push(decoder.decode());
    parser.end();
  } catch (error) {
    void reader.cancel().catch(() => undefined);
    throw error;
  }
}

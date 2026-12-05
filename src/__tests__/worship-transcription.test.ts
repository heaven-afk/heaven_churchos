import { afterEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/worship-transcription/route";
import { matchLyricSlide } from "@/lib/listening/matches";
import type { PresentationSlide } from "@/types/presentation.types";

const url = "http://localhost:3200/api/worship-transcription";
const audio = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3]);

function clip(origin = "http://localhost:3200", size?: number) {
  return new Request(url, {
    method: "POST",
    headers: { origin, "Content-Type": "audio/webm;codecs=opus" },
    body: size ? new Uint8Array(size) : audio,
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Automatic worship transcription", () => {
  it("preserves a language switch so Yorùbá words can match saved lyrics", async () => {
    vi.stubEnv("VERCEL", "0");
    vi.stubEnv("WORSHIP_TRANSCRIPTION_API_KEY", "fixture");
    const provider = vi.fn<typeof fetch>().mockResolvedValue(Response.json({
      candidates: [{ content: { parts: [{ text: "We praise you Lord. oluwa ni oluso aguntan mi" }] } }],
    }));
    vi.stubGlobal("fetch", provider);

    const response = await POST(clip());
    expect(response.status).toBe(200);
    const { transcript } = await response.json();
    const slides: PresentationSlide[] = [{
      id: "yoruba",
      text: "Olúwa ni olùṣọ́ àgùntàn mi",
      layout: "full-screen",
      background: { id: "default-black", name: "Black", type: "color" },
    }];
    expect(matchLyricSlide(transcript, slides)?.index).toBe(0);

    const body = JSON.parse(String(provider.mock.calls[0][1]?.body));
    expect(body.contents[0].parts[1].inlineData.mimeType).toBe("audio/webm");
    expect(body.contents[0].parts[0].text).toContain("Preserve language switches");
    expect(body.generationConfig.language).toBeUndefined();
  });

  it("rejects missing configuration and blocks cross-origin or oversized clips", async () => {
    vi.stubEnv("VERCEL", "0");
    vi.stubEnv("WORSHIP_TRANSCRIPTION_API_KEY", "");
    expect(await (await GET(new Request(url))).json()).toEqual({ enabled: false });
    expect((await POST(clip())).status).toBe(503);

    vi.stubEnv("WORSHIP_TRANSCRIPTION_API_KEY", "fixture");
    expect((await POST(clip("https://another.example"))).status).toBe(403);
    expect((await POST(clip("http://localhost:3200", 256 * 1024 + 1))).status).toBe(413);
  });

  it("accepts the browser host when Next normalizes the route URL to localhost", async () => {
    vi.stubEnv("VERCEL", "0");
    vi.stubEnv("WORSHIP_TRANSCRIPTION_API_KEY", "");
    const request = new Request(url, {
      method: "POST",
      headers: { origin: "http://127.0.0.1:3200", host: "127.0.0.1:3200" },
    });
    expect((await POST(request)).status).toBe(503);
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { downloadSwb, resolveLink } from "./load";

const LINK = "https://files.example.com/diary.swb";

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Answers every request with the next of these, or fails with it when it is an error. */
function stubFetch(...answers: (Response | Error)[]) {
  const fetch = vi.fn(async (_url: URL, _options: RequestInit) => {
    const answer = answers.shift();
    if (!answer) throw new Error("There was one request too many.");
    if (answer instanceof Error) throw answer;
    return answer;
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

/** A body that arrives in these parts. After an error the connection is gone. */
function bodyOf(...parts: (number[] | Error)[]): ReadableStream<Uint8Array<ArrayBuffer>> {
  return new ReadableStream({
    pull(controller) {
      const part = parts.shift();
      if (part instanceof Error) controller.error(part);
      else if (part) controller.enqueue(Uint8Array.from(part));
      else controller.close();
    },
  });
}

/** What a browser throws for every request that fails. */
const failed = () => new TypeError("Failed to fetch");

describe("resolveLink", () => {
  it("keeps a normal link", () => {
    expect(resolveLink(LINK).href).toBe(LINK);
    expect(resolveLink(` ${LINK}?version=2\n`).href).toBe(`${LINK}?version=2`);
    expect(resolveLink("http://localhost:3000/a.swb").href).toBe("http://localhost:3000/a.swb");
  });

  it("completes a path with the address of the page", () => {
    expect(resolveLink("/samples/diary.swb", "https://example.com/view/").href).toBe(
      "https://example.com/samples/diary.swb",
    );
  });

  it("turns a GitHub page about a file into the file", () => {
    const file = "https://raw.githubusercontent.com/example/apps/main/my%20apps/diary.swb";
    const page = "https://github.com/example/apps/blob/main/my%20apps/diary.swb";
    expect(resolveLink(page).href).toBe(file);
    expect(resolveLink(`${page}?raw=true#top`).href).toBe(file);
    expect(resolveLink(page.replace("/blob/", "/raw/")).href).toBe(file);
    expect(resolveLink(page.replace("github.com", "www.github.com")).href).toBe(file);
  });

  it("leaves other GitHub links alone", () => {
    for (const link of [
      "https://github.com/example/apps",
      "https://github.com/example/apps/releases/download/v1/diary.swb",
      "https://github.example.com/example/apps/blob/main/diary.swb",
    ]) {
      expect(resolveLink(link).href).toBe(link);
    }
  });

  it("explains a link that is not complete", () => {
    for (const link of ["", "diary.swb", "example.com/diary.swb", "https://"]) {
      expect(() => resolveLink(link), link).toThrow(
        expect.objectContaining({
          code: "bad-link",
          message:
            "This link is not complete. A link starts with https:// and points to a .swb or .sh file.",
        }),
      );
    }
  });

  it("only takes links to web servers", () => {
    for (const link of ["file:///c:/diary.swb", "javascript:alert(1)", "ftp://example.com/a.swb"]) {
      expect(() => resolveLink(link), link).toThrow(
        expect.objectContaining({
          code: "bad-link",
          message: "Only links that start with https:// or http:// can be opened.",
        }),
      );
    }
  });
});

describe("a link with a name in it", () => {
  it("is refused, because browsers do not load it", () => {
    for (const link of ["https://reader@example.com/a.swb", "https://:word@example.com/a.swb"]) {
      expect(() => resolveLink(link), link).toThrow(
        expect.objectContaining({
          code: "bad-link",
          message:
            "A link with a user name or a password in it cannot be opened. Use a link without them.",
        }),
      );
    }
  });
});

describe("downloadSwb", () => {
  it("downloads the file without cookies", async () => {
    const fetch = stubFetch(new Response(bodyOf([1, 2], [3])));
    expect(await downloadSwb(LINK)).toEqual(Uint8Array.of(1, 2, 3));
    const [url, options] = fetch.mock.calls[0]!;
    expect(url.href).toBe(LINK);
    expect(options).toMatchObject({ credentials: "omit", referrerPolicy: "no-referrer" });
  });

  it("tells the progress, and the size when the server tells it", async () => {
    const headers = { "content-length": "5" };
    stubFetch(
      new Response(bodyOf([1, 2], [3, 4, 5]), { headers }),
      new Response(bodyOf([1, 2], [3, 4, 5])),
      new Response(bodyOf([1, 2], [3, 4, 5]), {
        headers: { ...headers, "content-encoding": "gzip" },
      }),
    );
    const progressOf = async () => {
      const steps: [number, number | null][] = [];
      await downloadSwb(LINK, { onProgress: (loaded, total) => steps.push([loaded, total]) });
      return steps;
    };
    expect(await progressOf()).toEqual([
      [2, 5],
      [5, 5],
    ]);
    const withoutTotal = [
      [2, null],
      [5, null],
    ];
    expect(await progressOf()).toEqual(withoutTotal);
    // The server counts the packed bytes, and the page only sees the unpacked ones.
    expect(await progressOf()).toEqual(withoutTotal);
  });

  it("reads an answer without a body", async () => {
    stubFetch(new Response(null));
    expect(await downloadSwb(LINK)).toEqual(new Uint8Array());
  });

  it("stops when the file is too large", async () => {
    const tooLarge = expect.objectContaining({ code: "too-large" });
    const fetch = stubFetch(
      new Response(bodyOf([1, 2, 3, 4]), { headers: { "content-length": "4" } }),
      new Response(bodyOf([1, 2], [3, 4], [5, 6])),
      new Response(bodyOf([1, 2, 3])),
    );
    const onProgress = vi.fn();
    await expect(downloadSwb(LINK, { maxSize: 3, onProgress })).rejects.toThrow(tooLarge);
    expect(onProgress).not.toHaveBeenCalled();
    await expect(downloadSwb(LINK, { maxSize: 3 })).rejects.toThrow(tooLarge);
    expect(await downloadSwb(LINK, { maxSize: 3 })).toHaveLength(3);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("explains an answer that is an error", async () => {
    for (const [status, message] of [
      [404, "There is no file at this link (error 404). Check the link."],
      [
        403,
        "The server did not send the file (error 403). Check that the link works without signing in.",
      ],
      [
        401,
        "The server did not send the file (error 401). Check that the link works without signing in.",
      ],
      [400, "The server did not send the file (error 400). Check the link."],
      [414, "The server did not send the file (error 414). Check the link."],
      [410, "There is no file at this link (error 410). Check the link."],
      [429, "The server did not send the file (error 429). Try again later."],
      [500, "The server did not send the file (error 500). Try again later."],
    ] as const) {
      stubFetch(new Response("No", { status }));
      await expect(downloadSwb(LINK)).rejects.toThrow(
        expect.objectContaining({ code: "http-status", message }),
      );
    }
  });

  it("tells a server that refuses other websites from one that is not there", async () => {
    const fetch = stubFetch(failed(), new Response(null), failed(), failed());
    await expect(downloadSwb(LINK)).rejects.toThrow(
      expect.objectContaining({
        code: "blocked-by-server",
        message: "files.example.com does not let other websites read this file.",
      }),
    );
    expect(fetch.mock.calls[1]![1]).toMatchObject({ method: "HEAD", mode: "no-cors" });
    await expect(downloadSwb(LINK)).rejects.toThrow(
      expect.objectContaining({
        code: "network",
        message: "The file could not be loaded. Check the link and your internet connection.",
      }),
    );
  });

  it("explains a connection that breaks off in the middle of the file", async () => {
    stubFetch(new Response(bodyOf([1, 2], new TypeError("network error"))));
    await expect(downloadSwb(LINK)).rejects.toThrow(expect.objectContaining({ code: "network" }));
  });

  it("does not ask the server again after somebody stopped the download", async () => {
    const controller = new AbortController();
    controller.abort();
    const fetch = stubFetch(new DOMException("Stopped", "AbortError"));
    await expect(downloadSwb(LINK, { signal: controller.signal })).rejects.toMatchObject({
      name: "AbortError",
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0]![1].signal).toBe(controller.signal);
  });

  it("stops in the middle of the file", async () => {
    const controller = new AbortController();
    const fetch = stubFetch(
      new Response(bodyOf([1, 2], new DOMException("Stopped", "AbortError"))),
    );
    const download = downloadSwb(LINK, {
      signal: controller.signal,
      onProgress: () => controller.abort(),
    });
    await expect(download).rejects.toMatchObject({ name: "AbortError" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("does not ask for an http:// link on a secure page", async () => {
    vi.stubGlobal("location", new URL("https://example.com/view"));
    const fetch = stubFetch(new Response(bodyOf([1])), new Response(bodyOf([2])));
    await expect(downloadSwb("http://files.example.com/diary.swb")).rejects.toThrow(
      expect.objectContaining({
        code: "blocked-by-browser",
        message: "Browsers do not load an http:// link from a secure page.",
      }),
    );
    expect(fetch).not.toHaveBeenCalled();

    // Browsers trust the computer that they run on.
    expect(await downloadSwb("http://localhost:3000/diary.swb")).toEqual(Uint8Array.of(1));
    expect(await downloadSwb("samples/diary.swb")).toEqual(Uint8Array.of(2));
    expect(fetch.mock.calls[1]![0].href).toBe("https://example.com/samples/diary.swb");
  });
});

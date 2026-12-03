import { redirect } from "next/navigation";
import { StreamPayload } from "../types";

// export function redirectOutBound(
//   params: {
//     sort?: string;
//     search?: string;
//     page?: string;
//   },
//   totalPageNumber: number,
//   category?: string,
// ) {
//   const searchParam = new URLSearchParams(params);
//   const pageNumber = Number(params.page);
//   if (params.page && (pageNumber < 1 || isNaN(pageNumber))) {
//     searchParam.set("page", "1");
//     redirectToModels(searchParam.toString(), category);
//   } else if (pageNumber > totalPageNumber && totalPageNumber != 0) {
//     searchParam.set("page", totalPageNumber.toString());
//     redirectToModels(searchParam.toString(), category);
//   }
// }

export function urlBuilder(params?: URLSearchParams, category?: string) {
  const base = category ? `/3d-models/categories/${category}` : "/3d-models";
  const searchParams = params?.toString();
  return searchParams ? `${base}?${searchParams}` : base;
}

export function clampPage(page: string, totalPageNumber: number) {
  const pageNumber = Number(page);
  if (pageNumber < 1 || totalPageNumber === 0 || Number.isNaN(pageNumber)) {
    return 1;
  }
  return Math.min(pageNumber, totalPageNumber);
}

export function redirectToModels(
  params?: URLSearchParams,
  category?: string,
): never {
  const url = urlBuilder(params, category);
  redirect(url);
}

export function getSearchParams(searchParams: {
  search?: string;
  sort?: string;
  page?: string;
}) {
  const params = searchParams;
  const search = params.search?.toLowerCase() || "";
  const sortValue = params.sort?.toLowerCase() || "";
  const page = Number(params.page) || 1;

  const sort = ["alpha", "popular", "recent", ""].includes(sortValue)
    ? sortValue
    : null;

  return { search, sort, page, pageString: params.page || "" };
}

const MAX_FRAME_CHAR_SIZE = 1_000_000;
// A complete card tag at the start of the buffer.
const CARD_TAG = /^<<Card:\s*\{?(\d+)\}?\s*>>/;
// A buffer that is still a prefix of a card tag ("<", "<<Ca", "<<Card: 1", ...),
// so we must wait for more data before deciding what it is.
const PARTIAL_CARD_TAG = /^<(<(C(a(r(d(:\s*\{?\d*\}?\s*>?)?)?)?)?)?)?$/;

export async function* readStream(
  responseBody: ReadableStream<Uint8Array<ArrayBuffer>>,
): AsyncGenerator<StreamPayload> {
  const reader = responseBody.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += value ? decoder.decode(value, { stream: true }) : "";
      if (done) buffer += decoder.decode();
      if (buffer.length > MAX_FRAME_CHAR_SIZE) {
        throw new Error("Event stream frame exceeded maximum allowed size.");
      }

      while (buffer) {
        const start = buffer.indexOf("<");

        // No possible tag: everything is plain text.
        if (start === -1) {
          yield { type: "text", content: buffer };
          buffer = "";
          break;
        }

        // Flush the text before the possible tag.
        if (start > 0) {
          yield { type: "text", content: buffer.slice(0, start) };
          buffer = buffer.slice(start);
        }

        // Complete tag: emit the card, then KEEP SCANNING the rest of the buffer
        // (it may contain more tags, or the start of the next one).
        const match = CARD_TAG.exec(buffer);
        if (match) {
          yield { type: "card", id: Number(match[1]) };
          buffer = buffer.slice(match[0].length);
          continue;
        }

        // Could still become a tag: wait for the next network chunk.
        if (!done && PARTIAL_CARD_TAG.test(buffer)) break;

        // Not a card tag: emit up to the next "<" as plain text and keep scanning.
        const next = buffer.indexOf("<", 1);
        const cut = next === -1 ? buffer.length : next;
        yield { type: "text", content: buffer.slice(0, cut) };
        buffer = buffer.slice(cut);
      }
      if (done) break;
    }
  } finally {
    reader.cancel().catch(() => {});
  }
}

export function getClientIp(req: Request): string {
  return (
    req.headers.get("x-nf-client-connection-ip") ??
    req.headers.get("x-forward-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

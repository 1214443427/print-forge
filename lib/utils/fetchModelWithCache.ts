import { Model } from "@/lib/types";

const cache = new Map<number, Promise<Model | null>>();

export function fetchModel(id: number) {
  let promise = cache.get(id);
  if (!promise) {
    promise = fetch(`/api/models/${id}`)
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null);
    cache.set(id, promise);
  }

  return promise;
}

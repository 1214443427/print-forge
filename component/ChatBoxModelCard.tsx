"use client";
import { Model } from "@/lib/types";
import { Suspense, use } from "react";
import Image from "next/image";
import LikesWidget from "./LikesWidget";
import Link from "next/link";

const cache = new Map<number, Promise<Model | null>>();

function fetchModel(id: number) {
  let promise = cache.get(id);
  if (!promise) {
    promise = fetch(`/api/models/${id}`)
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null);
    cache.set(id, promise);
  }

  return promise;
}
function Card({ id }: { id: number }) {
  const data = use(fetchModel(id));
  return (
    <div className="p-2 pr-3 flex w-3/4 border bg-white rounded-2xl my-1">
      {data ? (
        <Link
          href={`/3d-models/${id}`}
          className="flex gap-2 items-center w-full"
        >
          <Image
            src={data.image}
            width={45}
            height={45}
            alt={data.description}
            className="rounded-2xl aspect-square object-contain h-11.25 w-11.25"
          />
          <div className="flex flex-col content-end w-full min-w-0">
            <h4 className="truncate" title={data.name}>
              {data.name}
            </h4>
            <div className="flex justify-between">
              <p className="capitalize text-gray-500 text-sm">
                {data.category}
              </p>
              <LikesWidget likes={data.likes} style="small" />
            </div>
          </div>
        </Link>
      ) : (
        <p>
          We couldn't find the item. Please try searching for it directly in the
          search bar.
        </p>
      )}
    </div>
  );
}

function CardSkeleton() {
  return (
    <div className="p-2 pr-3 flex gap-2 w-3/4 border bg-white rounded-2xl my-1 animate-pulse">
      <div className="size-11.25 rounded-2xl bg-gray-200" />
      <div className="flex flex-col gap-2 grow justify-center">
        <div className="h-3 w-3/4 rounded bg-gray-200" />
        <div className="h-3 w-1/3 rounded bg-gray-200" />
      </div>
    </div>
  );
}

function ChatBoxModelCard({ id }: { id: number }) {
  return (
    <Suspense fallback={<CardSkeleton />}>
      <Card id={id} />
    </Suspense>
  );
}

export default ChatBoxModelCard;

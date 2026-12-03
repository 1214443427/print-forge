import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import z from "zod";
import { RateLimitResult } from "./types";

const redis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? Redis.fromEnv()
    : null;

if (!redis) {
  throw new Error("Set up upstash");
}

const burstLimiter = new Ratelimit({
  redis,
  prefix: "printforge:chat:burst",
  limiter: Ratelimit.slidingWindow(8, "1 m"),
});

const dailyLimiter = new Ratelimit({
  redis,
  prefix: "printforge:chat:daily",
  limiter: Ratelimit.slidingWindow(100, "1 d"),
});

export async function checkRateLimit(ip: string): Promise<RateLimitResult> {
  const [burst, daily] = await Promise.all([
    burstLimiter.limit(ip),
    dailyLimiter.limit(ip),
  ]);

  if (!daily.success) {
    return {
      ok: false,
      status: 429,
      message:
        "You have reached today's message limit. Comeback tomorrow or browse at your own pace.",
      retryAfterSeconds: Math.ceil((daily.reset - Date.now()) / 1000),
    };
  }
  if (!burst.success) {
    return {
      ok: false,
      status: 429,
      message: "You are sending messages too quickly. Please wait a moment.",
      retryAfterSeconds: Math.ceil((burst.reset - Date.now()) / 1000),
    };
  }
  return {
    ok: true,
  };
}

import z from "zod";
import { MAX_USER_MESSAGE_CHARS, MAX_MESSAGES_IN_REQUEST } from "./config";

export type Category = {
  name: string;
  slug: string;
};

export type Model = {
  id: number;
  name: string;
  description: string;
  likes: number;
  image: string;
  category: string;
  dateAdded: string;
};

export const chunkSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), content: z.string().max(4000) }),
  z.object({ type: z.literal("card"), id: z.number().int().nonnegative() }),
]);

export const messageSchema = z
  .object({
    role: z.enum(["user", "assistant"]),
    message: z.array(chunkSchema).max(30),
  })
  .refine(
    (message) =>
      message.role !== "user" ||
      message.message.reduce(
        (len, chunk) =>
          len + (chunk.type === "text" ? chunk.content.length : 0),
        0,
      ) <= MAX_USER_MESSAGE_CHARS,
    {
      message: `User messages are limited to ${MAX_USER_MESSAGE_CHARS} characters.`,
    },
  );

export type ChatMessage = z.infer<typeof messageSchema> & {
  error?: string;
  loading?: boolean;
};

export type StreamPayload = z.infer<typeof chunkSchema>;

export const chatRequestSchema = z.object({
  messages: z
    .array(messageSchema)
    .min(1)
    .max(MAX_MESSAGES_IN_REQUEST)
    .refine((messages) => messages.at(-1)?.role === "user", {
      message: "The last message must be from the user.",
    }),
});

export type RateLimitResult =
  | { ok: true }
  | { ok: false; status: number; message: string; retryAfterSeconds?: number };

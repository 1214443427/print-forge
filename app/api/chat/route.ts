import { agent } from "@/lib/agent";
import { checkRateLimit } from "@/lib/chatLimits";
import { MAX_HISTORY_FOR_MODEL } from "@/lib/config";
import { ChatMessage, chatRequestSchema, StreamPayload } from "@/lib/types";
import { getClientIp } from "@/lib/utils/utils";
import {
  AgentInputItem,
  assistant,
  InputGuardrailTripwireTriggered,
  MCPServerStreamableHttp,
  run,
  user,
} from "@openai/agents";
import z from "zod";

// // Kill switch: set to true to re-enable the chat assistant.
// const CHAT_ENABLED = true;

// // Debug: set to true to stream a partial fake reply that fails mid-stream.
// // Skips the agent and MCP server entirely. Keep false outside of testing.
// const SIMULATE_INTERRUPTED_STREAM = true;

// function simulatedInterruptedStream() {
//   const encoder = new TextEncoder();
//   const chunks = [
//     "Sure! Here's a planter you might like: ",
//     "<<Card: 2>>",
//     "It prints without supports and fits most ",
//   ];
//   const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

//   return new Response(
//     new ReadableStream({
//       async start(controller) {
//         for (const chunk of chunks) {
//           await wait(400);
//           controller.enqueue(encoder.encode(chunk));
//         }
//         await wait(400);
//         controller.error(new Error("Simulated mid-stream interruption."));
//       },
//     }),
//     { headers: { "Content-Type": "text/plain; charset=utf-8" } },
//   );
// }

export async function POST(req: Request) {
  // if (SIMULATE_INTERRUPTED_STREAM) {
  //   return simulatedInterruptedStream();
  // }

  // if (!CHAT_ENABLED || Math.random() > 0.5) {
  //   return Response.json(
  //     { message: "The assistant is temporarily unavailable." },
  //     { status: 503 },
  //   );
  // }

  const limit = await checkRateLimit(getClientIp(req));

  if (!limit.ok) {
    return Response.json(
      { message: limit.message },
      {
        status: limit.status,
        headers: limit.retryAfterSeconds
          ? { "Retry-After": String(limit.retryAfterSeconds) }
          : undefined,
      },
    );
  }

  const data = await req.json().catch(() => null);

  const parseResult = z.safeParse(chatRequestSchema, data);
  if (!parseResult.success) {
    return Response.json(
      { message: parseResult.error.issues[0]?.message ?? "Malformed request." },
      { status: 400 },
    );
  }
  const messages = parseResult.data.messages.slice(-MAX_HISTORY_FOR_MODEL); //Only process up to max history messages.

  const encoder = new TextEncoder();

  const mcpServer = new MCPServerStreamableHttp({
    name: "PrintForge MCP",
    url: new URL("/api/mcp", req.url).toString(),
  });

  await mcpServer.connect();
  const input: AgentInputItem[] = messages.map((message) => {
    let textMessage: string = "";
    message.message.forEach((chunk) =>
      chunk.type === "text"
        ? (textMessage += chunk.content)
        : (textMessage += `<<Card: ${chunk.id}>>`),
    );
    return message.role === "assistant"
      ? assistant(textMessage)
      : user(textMessage);
  });

  //  ** ---- toTextStream() Method  ---- **
  // const result = await run(agent.clone({ mcpServers: [mcpServer] }), input, {
  //   maxTurns: 5,
  //   stream: true,
  //   signal: req.signal,
  // });

  // result.completed
  //   .catch((err) => {
  //     if (!req.signal.aborted) console.error(err);
  //   })
  //   .finally(() => mcpServer.close()); // Promise.finally() runs when a promise is fulfilled or rejected.

  // return new Response(
  //   result.toTextStream().pipeThrough(new TextEncoderStream()),
  //   {
  //     headers: {
  //       "Content-Type": "text/plain; charset=utf-8",
  //       "Cache-Control": "no-cache, no-transform",
  //       "X-Content-Type-Options": "nosniff",
  //     },
  //   },
  // );

  //  ** ---- Manual Stream  ---- **
  const readableStream = new ReadableStream({
    async start(controller) {
      const send = (text: string) => {
        if (req.signal.aborted) return;
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          console.error("Stream is aborted.");
        }
      };

      try {
        const agentStream = await run(
          agent.clone({ mcpServers: [mcpServer] }),
          input,
          {
            maxTurns: 5,
            stream: true,
            signal: req.signal,
          },
        );

        for await (const event of agentStream) {
          if (
            event.type === "raw_model_stream_event" &&
            event.data.type === "output_text_delta"
          ) {
            send(event.data.delta);
          }
        }
        await agentStream.completed;
        controller.close();
      } catch (error) {
        if (error instanceof InputGuardrailTripwireTriggered) {
          send(
            "I can only help you find 3D-printable models on PrintForge. What are you looking to print?",
          );
          controller.close();
        } else if (!req.signal.aborted) {
          console.error(error);
          controller.error(error); // Trigger an controller error to be caught down stream. Returning error here will not work since a stream already established a 200 connection.
        }
      } finally {
        await mcpServer.close();
      }
    },
  });

  return new Response(readableStream, {
    // The response must be returned in POST, not in start.
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "X-Content-Type-Options": "nosniff",
      Connection: "keep-alive",
    },
  });
}

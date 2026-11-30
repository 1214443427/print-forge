import { ChatMessage } from "@/lib/types";
import Markdown from "react-markdown";
import ChatBoxModelCard from "./ChatBoxModelCard";
import { useSmoothReveal } from "@/hook/useSmoothReveal";

function StreamedText({
  chunks,
  streamed = true,
}: {
  chunks: ChatMessage["message"];
  streamed?: boolean;
}) {
  const total = chunks.reduce(
    (prev, curr) => prev + (curr.type === "text" ? curr.content.length : 1),
    0,
  );

  let budget = useSmoothReveal(total, streamed);

  return chunks.map((chunk, index) => {
    if (budget <= 0) return null;
    if (chunk.type === "text") {
      const displayedContent = chunk.content.slice(0, budget);
      budget -= displayedContent.length;
      return <Markdown key={index}>{displayedContent}</Markdown>;
    } else {
      budget -= 1;
      return <ChatBoxModelCard id={chunk.id} key={index} />;
    }
  });
}

export default StreamedText;

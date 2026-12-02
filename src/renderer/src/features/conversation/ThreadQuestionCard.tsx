import type { AgentMessage, AgentProfile } from "@openbot/ui/data";
import type { JSX } from "@solidjs/web";
import { QuestionPromptBubble, UiBlockPrompt } from "./conversation-cards";

interface ThreadQuestionCardOptions {
  agents: () => AgentProfile[];
  onSelectAgent: (agentId: string) => void;
  onOpenLink: (url: string) => void;
}

export function createThreadQuestionCard(options: ThreadQuestionCardOptions) {
  return (message: AgentMessage): JSX.Element | undefined => {
    const prompt = message.questionPrompt;
    const resolution = prompt?.resolution;
    if (!prompt || !resolution) return undefined;
    const block = message.uiBlock?.state.status === "pending" ? undefined : message.uiBlock;
    return (
      <article data-chat-search-message={message.id} class="question-prompt-history-entry">
        {block ? (
          <UiBlockPrompt
            block={block}
            agents={options.agents()}
            onSelectAgent={options.onSelectAgent}
            onOpenLink={options.onOpenLink}
          />
        ) : (
          <QuestionPromptBubble
            questions={prompt.questions}
            resolution={resolution}
            onSubmit={async () => false}
            onOpenLink={options.onOpenLink}
          />
        )}
      </article>
    );
  };
}

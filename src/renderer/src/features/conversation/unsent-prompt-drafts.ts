export interface UnsentPromptResolution {
  text: string;
  holdNewPrompt: boolean;
}

export class UnsentPromptDraftTracker {
  #preview: { chat: string; key: string; text: string } | undefined;
  readonly #typed = new Map<string, Record<string, string>>();
  readonly #openByChat = new Map<string, string>();
  readonly #submitting = new Set<string>();

  static storageKey(chat: string, promptKey: string): string {
    return JSON.stringify([chat, promptKey]);
  }

  keepPreview(chat: string, promptKey: string | null, text: string | undefined): void {
    this.#preview = text === undefined || promptKey === null ? undefined : { chat, key: promptKey, text };
  }

  keepTyped(chat: string, promptKey: string | null, drafts: Record<string, string> | undefined): void {
    if (promptKey === null) return;
    const key = UnsentPromptDraftTracker.storageKey(chat, promptKey);
    if (drafts) this.#typed.set(key, drafts);
    else this.#typed.delete(key);
  }

  typedOf(chat: string, promptKey: string | null): Record<string, string> | undefined {
    if (promptKey === null) return undefined;
    return this.#typed.get(UnsentPromptDraftTracker.storageKey(chat, promptKey));
  }

  beginSubmit(
    chat: string,
    promptKey: string | null,
  ): (accepted: boolean, currentKey: string | null) => string | undefined {
    if (promptKey === null) return () => undefined;
    const key = UnsentPromptDraftTracker.storageKey(chat, promptKey);
    this.#submitting.add(key);
    return (accepted, currentKey) => {
      this.#submitting.delete(key);
      if (accepted) {
        this.#typed.delete(key);
        if (this.#openByChat.get(chat) === promptKey) this.#openByChat.delete(chat);
        return undefined;
      }
      if (currentKey === promptKey) return undefined;
      if (this.#openByChat.get(chat) === promptKey) {
        if (currentKey === null) this.#openByChat.delete(chat);
        else this.#openByChat.set(chat, currentKey);
      }
      return this.#takeTypedText(key);
    };
  }

  syncOpenPrompt(chat: string, promptKey: string | null): UnsentPromptResolution | undefined {
    const preview = this.#preview;
    const previewText = preview && preview.chat === chat && preview.key !== promptKey ? preview.text : undefined;
    if (previewText !== undefined) this.#preview = undefined;
    const previousKey = this.#openByChat.get(chat) ?? null;
    let typedText: string | undefined;
    if (previousKey !== null && previousKey !== promptKey) {
      const key = UnsentPromptDraftTracker.storageKey(chat, previousKey);
      if (this.#submitting.has(key)) {
        if (previewText === undefined) return undefined;
        return { text: previewText, holdNewPrompt: promptKey !== null };
      }
      typedText = this.#takeTypedText(key);
    }
    if (promptKey === null) this.#openByChat.delete(chat);
    else this.#openByChat.set(chat, promptKey);
    const text = [previewText, typedText].filter((part): part is string => Boolean(part)).join("\n\n");
    if (!text) return undefined;
    return { text, holdNewPrompt: promptKey !== null };
  }

  #takeTypedText(key: string): string | undefined {
    const drafts = this.#typed.get(key);
    this.#typed.delete(key);
    if (!drafts) return undefined;
    const joined = Object.values(drafts)
      .map((value) => value.trim())
      .filter(Boolean)
      .join("\n\n");
    return joined || undefined;
  }
}

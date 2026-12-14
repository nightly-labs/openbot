export function createComposerSendGate(holdsClosedField: boolean) {
  let submitted = false;
  let closing = false;
  let closedAfterSend = false;
  return {
    focus() {
      submitted = false;
      closing = false;
      closedAfterSend = false;
    },
    edit() {
      submitted = false;
    },
    allowRetry() {
      submitted = false;
    },
    submit(fieldFocused: boolean): boolean {
      if (submitted) return false;
      submitted = true;
      closing = fieldFocused;
      return true;
    },
    ignoresFieldText(): boolean {
      return closing || closedAfterSend;
    },
    endEditing(): boolean {
      const sentDraft = closing;
      closing = false;
      closedAfterSend = sentDraft && holdsClosedField;
      return sentDraft;
    },
  };
}

import type { MobileText } from "@/shared/lib/text";

export function failureReason(text: Pick<MobileText, "errorMessage">, error: unknown, title: string): string | null {
  const reason = text.errorMessage(error, title);
  return reason === title ? null : reason;
}

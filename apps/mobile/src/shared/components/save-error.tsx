import { errorReference } from "@openbot/user-errors";
import { Typography } from "heroui-native";
import { View } from "react-native";
import { ErrorReference } from "@/shared/components/error-reference";
import type { SaveFailure } from "@/shared/lib/save-failure";

type SaveErrorSource =
  | { failure: SaveFailure | null; error?: never; cause?: never }
  | { failure?: never; error: string | null; cause?: unknown };

export function SaveError({
  failure,
  error: text,
  cause: textCause,
  align,
  className,
}: SaveErrorSource & {
  align?: "center";
  className?: string;
}) {
  const error = failure ? failure.message : (text ?? null);
  const cause = failure ? failure.cause : textCause;
  if (!error) return null;
  const reference = cause === undefined ? null : errorReference(cause);
  return (
    <View className={className ? `gap-0.5 ${className}` : "gap-0.5"}>
      <Typography.Paragraph align={align} accessibilityRole="alert" className="text-danger-text">
        {error}
      </Typography.Paragraph>
      <ErrorReference reference={reference} align={align} />
    </View>
  );
}

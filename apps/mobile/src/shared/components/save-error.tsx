import { errorReference } from "@openbot/user-errors";
import { Typography } from "heroui-native";
import { View } from "react-native";
import { ErrorReference } from "@/shared/components/error-reference";

export function SaveError({
  error,
  cause,
  align,
  className,
}: {
  error: string | null;
  cause?: unknown;
  align?: "center";
  className?: string;
}) {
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

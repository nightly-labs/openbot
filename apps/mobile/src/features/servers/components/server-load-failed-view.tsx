import { LoadFailedView } from "@/shared/components/states/state-views";
import { distinctDetail } from "@/shared/lib/save-failure";
import { useText } from "@/shared/lib/text";

export function ServerLoadFailedView({
  title,
  error,
  retrying,
  onRetry,
}: {
  title: string;
  error: unknown;
  retrying?: boolean;
  onRetry?: () => void;
}) {
  const { errorMessage } = useText();
  return (
    <LoadFailedView
      title={title}
      message={distinctDetail(errorMessage(error, title), title)}
      error={error}
      retrying={retrying}
      onRetry={onRetry}
    />
  );
}

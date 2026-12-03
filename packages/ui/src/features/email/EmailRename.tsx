import type { EmailAccount } from "@openbot/contracts/ipc";
import { EMAIL_LIMITS } from "@openbot/contracts/ipc";
import { ConfirmDialog, Input, Pencil } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createSignal, untrack } from "solid-js";
import type { EmailModel } from "./email-model";

export function RenameDialog(props: { model: EmailModel; account: EmailAccount; onClose: () => void }) {
  const { t } = useText();
  const [name, setName] = createSignal(untrack(() => props.account.name));
  const [pending, setPending] = createSignal(false);
  const save = async () => {
    if (pending()) return;
    const next = name().trim();
    if (next === props.account.name) {
      props.onClose();
      return;
    }
    setPending(true);
    const saved = await props.model.renameAccount(props.account.id, next);
    setPending(false);
    if (saved) props.onClose();
  };
  return (
    <ConfirmDialog
      open
      tone="default"
      icon={<Pencil />}
      initialFocus="field"
      pending={pending()}
      title={t("email.rename.title", { address: props.account.address })}
      description={t("email.rename.description", { address: props.account.address })}
      confirmLabel={t("email.rename.save")}
      onCancel={props.onClose}
      onConfirm={save}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <Input
          aria-label={t("email.rename.name")}
          maxlength={EMAIL_LIMITS.name}
          value={name()}
          onValueChange={setName}
        />
      </form>
    </ConfirmDialog>
  );
}

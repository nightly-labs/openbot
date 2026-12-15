import { Pencil, Plus, Search, Trash2 } from "../../icons";

export function SearchIcon() {
  return <Search class="size-4" />;
}

export function PlusIcon() {
  return <Plus class="size-[18px]" />;
}

export function EditIcon() {
  return <Pencil class="agent-context-icon size-4" />;
}

export function DeleteIcon() {
  return <Trash2 class="agent-context-icon agent-context-danger-icon size-4" />;
}

import { File, Paths } from "expo-file-system";
import {
  decodeLiveActivityRegistrations,
  emptyLiveActivityRegistrations,
  type LiveActivityRegistrationState,
  type LiveActivityRegistrationStorage,
} from "./live-activity-removals";

const FILE_NAME = "live-activity-registrations.json";

export const liveActivityRegistrationFile: LiveActivityRegistrationStorage = {
  load(): LiveActivityRegistrationState {
    try {
      const file = new File(Paths.document, FILE_NAME);
      if (!file.exists) return emptyLiveActivityRegistrations();
      return decodeLiveActivityRegistrations(JSON.parse(file.textSync()));
    } catch {
      return emptyLiveActivityRegistrations();
    }
  },
  save(state: LiveActivityRegistrationState): void {
    try {
      const file = new File(Paths.document, FILE_NAME);
      if (state.hosts.length === 0) {
        if (file.exists) file.delete();
        return;
      }
      file.writeSync(JSON.stringify(state));
    } catch {}
  },
};

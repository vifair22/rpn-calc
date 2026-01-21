import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";

type UpdateStatus = { level: string; message: string };

export function useUpdateStatusListener() {
  useEffect(() => {
    const unlistenPromise = listen<UpdateStatus>("update_status", (event) => {
      const { level, message } = event.payload;
      const prefix = "[update]";
      if (level === "warning") {
        console.warn(prefix, message);
        return;
      }
      if (level === "error") {
        console.error(prefix, message);
        return;
      }
      console.info(prefix, message);
    });
    return () => {
      void unlistenPromise.then((unlisten) => unlisten());
    };
  }, []);
}

"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { projectStoreFor, type ProjectSnapshot, type ProjectStore } from "@/lib/projectStore";
import type { ProjectFileState } from "@/lib/projectFile";

/** The learner's project file, shared by everything on a course lesson page. */
const ProjectContext = createContext<ProjectStore | null>(null);

export function ProjectProvider({ user, initial, children }: { user: string; initial: ProjectFileState; children: ReactNode }) {
  const [store] = useState(() => projectStoreFor(user, initial));
  useEffect(() => {
    store.restore();
    const save = () => {
      if (document.visibilityState === "hidden") void store.flush();
    };
    const warn = (e: BeforeUnloadEvent) => {
      if (!store.wouldLose) return;
      void store.flush();
      e.preventDefault();
    };
    document.addEventListener("visibilitychange", save);
    window.addEventListener("beforeunload", warn);
    return () => {
      document.removeEventListener("visibilitychange", save);
      window.removeEventListener("beforeunload", warn);
      void store.flush();
    };
  }, [store]);
  return <ProjectContext value={store}>{children}</ProjectContext>;
}

export function useProjectStore(): ProjectStore {
  const store = useContext(ProjectContext);
  if (!store) throw new Error("The project file is available only inside a course lesson");
  return store;
}

export const useSnapshot = (store: ProjectStore): ProjectSnapshot => useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
export const useProject = (): ProjectSnapshot => useSnapshot(useProjectStore());

export type WorkspaceStudyRequest = {
  id: string;
  file: File;
  intent: "summary" | "cards";
};
export const WORKSPACE_STUDY_EVENT = "skillx-workspace-study";
export function studyWorkspaceFile(file: File, intent: WorkspaceStudyRequest["intent"]) {
  window.dispatchEvent(new CustomEvent<WorkspaceStudyRequest>(WORKSPACE_STUDY_EVENT, {
    detail: { id: crypto.randomUUID(), file, intent },
  }));
}

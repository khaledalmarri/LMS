export type WorkspaceStudyRequest = {
  id: string;
  file: File;
  intent: "summary" | "cards";
  userId: string;
  workspaceId: string;
  documentId: string;
};
export const WORKSPACE_STUDY_EVENT = "skillx-workspace-study";
export function studyWorkspaceFile(file: File, intent: WorkspaceStudyRequest["intent"], meta: Pick<WorkspaceStudyRequest, "userId" | "workspaceId" | "documentId">) {
  window.dispatchEvent(new CustomEvent<WorkspaceStudyRequest>(WORKSPACE_STUDY_EVENT, {
    detail: { id: crypto.randomUUID(), file, intent, ...meta },
  }));
}

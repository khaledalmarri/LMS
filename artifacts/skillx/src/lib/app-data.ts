import { rest, uploadWorkspaceFile, downloadWorkspaceFile, deleteWorkspaceFile, type SkillXUser } from "./supabase";

export type Course = { id: string; owner_id: string; title: string; description: string; color: string; exam_name: string | null; exam_url: string | null; created_at: string };
export type PathStep = { id: string; owner_id: string; path_id: string; position: number; title: string; description: string; completed_at: string | null };
export type Workspace = { id: string; owner_id: string; course_id: string | null; title: string; description: string; created_at: string };
export type Folder = { id: string; owner_id: string; workspace_id: string; name: string; created_at: string };
export type DocumentRow = { id: string; workspace_id: string; folder_id: string | null; name: string; storage_path: string; mime_type: string; size_bytes: number; created_at: string };
export type Profile = { id: string; display_name: string; learning_goal: string; created_at: string };

const select = <T>(table: string, query = "") => rest<T[]>(`${table}?select=*${query ? `&${query}` : ""}`);

export const appData = {
  courses: () => select<Course>("courses", "order=created_at.desc"),
  course: async (id: string) => (await select<Course>("courses", `id=eq.${encodeURIComponent(id)}&limit=1`))[0],
  createCourse: (value: Pick<Course, "title" | "description" | "color"> & Partial<Pick<Course, "exam_name" | "exam_url">>) => rest<Course[]>("courses", {
    method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(value),
  }).then((rows) => rows[0]),
  pathSteps: (pathId: string) => select<PathStep>("path_steps", `path_id=eq.${encodeURIComponent(pathId)}&order=position.asc`),
  addPathStep: (pathId: string, position: number, title: string, description = "") => rest<PathStep[]>("path_steps", {
    method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ path_id: pathId, position, title, description }),
  }).then((rows) => rows[0]),
  completePathStep: (id: string, completed: boolean) => rest<PathStep[]>(`path_steps?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ completed_at: completed ? new Date().toISOString() : null }),
  }).then((rows) => rows[0]),
  workspaces: (courseId?: string) => select<Workspace>("workspaces", `${courseId ? `course_id=eq.${encodeURIComponent(courseId)}&` : ""}order=created_at.desc`),
  workspace: async (id: string) => (await select<Workspace>("workspaces", `id=eq.${encodeURIComponent(id)}&limit=1`))[0],
  createWorkspace: (value: Pick<Workspace, "title" | "description" | "course_id">) => rest<Workspace[]>("workspaces", {
    method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(value),
  }).then((rows) => rows[0]),
  folders: (workspaceId: string) => select<Folder>("folders", `workspace_id=eq.${encodeURIComponent(workspaceId)}&order=created_at.asc`),
  createFolder: (workspaceId: string, name: string) => rest<Folder[]>("folders", {
    method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ workspace_id: workspaceId, name }),
  }).then((rows) => rows[0]),
  documents: (workspaceId: string) => select<DocumentRow>("documents", `workspace_id=eq.${encodeURIComponent(workspaceId)}&order=created_at.desc`),
  download: (doc: DocumentRow) => downloadWorkspaceFile(doc.storage_path, doc.name, doc.mime_type),
  deleteDocument: async (doc: DocumentRow) => {
    await deleteWorkspaceFile(doc.storage_path);
    const deleted = await rest<DocumentRow[]>(`documents?id=eq.${encodeURIComponent(doc.id)}&workspace_id=eq.${encodeURIComponent(doc.workspace_id)}&select=id`, {
      method: "DELETE", headers: { Prefer: "return=representation" },
    });
    if (deleted.length !== 1) throw new Error("The file record could not be removed. Please try again.");
  },
  upload: async (user: SkillXUser, workspaceId: string, folderId: string | null, file: File) => {
    const mimeTypes: Record<string, string> = { pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", txt: "text/plain", md: "text/markdown" };
    const mimeType = mimeTypes[file.name.split(".").pop()?.toLowerCase() || ""];
    if (!mimeType || !file.size || file.size > 52428800) throw new Error("Choose a supported file between 1 byte and 50 MB.");
    const normalizedFile = new File([file], file.name, { type: mimeType });
    const safe = file.name.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-120);
    const storagePath = `${user.id}/${workspaceId}/${crypto.randomUUID()}-${safe}`;
    await uploadWorkspaceFile(storagePath, normalizedFile);
    return rest<DocumentRow[]>("documents", {
      method: "POST", headers: { Prefer: "return=representation" },
      body: JSON.stringify({ workspace_id: workspaceId, folder_id: folderId, name: file.name, storage_path: storagePath, mime_type: mimeType, size_bytes: file.size }),
    }).then((rows) => rows[0]);
  },
  profile: async () => (await select<Profile>("profiles", "limit=1"))[0],
  saveProfile: (id: string, displayName: string, learningGoal: string) => rest<Profile[]>("profiles?on_conflict=id", {
    method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify({ id, display_name: displayName, learning_goal: learningGoal }),
  }).then((rows) => rows[0]),
};

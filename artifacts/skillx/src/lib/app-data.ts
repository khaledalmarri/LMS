import { rest, uploadWorkspaceFile, type SkillXUser } from "./supabase";

export type Course = { id: string; owner_id: string; title: string; description: string; color: string; created_at: string };
export type Workspace = { id: string; owner_id: string; course_id: string | null; title: string; description: string; created_at: string };
export type Folder = { id: string; owner_id: string; workspace_id: string; name: string; created_at: string };
export type DocumentRow = { id: string; workspace_id: string; folder_id: string | null; name: string; mime_type: string; size_bytes: number; created_at: string };
export type Profile = { id: string; display_name: string; learning_goal: string; created_at: string };

const select = <T>(table: string, query = "") => rest<T[]>(`${table}?select=*${query ? `&${query}` : ""}`);

export const appData = {
  courses: () => select<Course>("courses", "order=created_at.desc"),
  course: async (id: string) => (await select<Course>("courses", `id=eq.${encodeURIComponent(id)}&limit=1`))[0],
  createCourse: (value: Pick<Course, "title" | "description" | "color">) => rest<Course[]>("courses", {
    method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(value),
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
  upload: async (user: SkillXUser, workspaceId: string, folderId: string | null, file: File) => {
    const safe = file.name.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-120);
    const storagePath = `${user.id}/${workspaceId}/${crypto.randomUUID()}-${safe}`;
    await uploadWorkspaceFile(storagePath, file);
    return rest<DocumentRow[]>("documents", {
      method: "POST", headers: { Prefer: "return=representation" },
      body: JSON.stringify({ workspace_id: workspaceId, folder_id: folderId, name: file.name, storage_path: storagePath, mime_type: file.type, size_bytes: file.size }),
    }).then((rows) => rows[0]);
  },
  profile: async () => (await select<Profile>("profiles", "limit=1"))[0],
  saveProfile: (id: string, displayName: string, learningGoal: string) => rest<Profile[]>("profiles?on_conflict=id", {
    method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify({ id, display_name: displayName, learning_goal: learningGoal }),
  }).then((rows) => rows[0]),
};

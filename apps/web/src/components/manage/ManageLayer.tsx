import { canManage, getViewMode } from "@/lib/session";
import { ManageBar } from "./ManageBar";

/** What floats over every page for the site's managers. Everyone else gets nothing of it. */
export async function ManageLayer() {
  if (!(await canManage())) return null;
  return <ManageBar view={await getViewMode()} />;
}

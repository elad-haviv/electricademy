import { getLevels } from "@/lib/levelStore";
import { seesHidden } from "@/lib/visibility";
import { ListMenu } from "./ListMenu";

/** The level of difficulty of a track. For the site's managers it opens the list of levels, to choose from and to change. */
export async function TrackLevel({ slug, title, after = "" }: { slug: string; title: string; /** Follows the level, when there is one. */ after?: string }) {
  const { levels, of } = await getLevels();
  const level = of.get(slug);
  if (await seesHidden()) return <ListMenu list="levels" items={levels.map((l) => ({ ...l, total: l.count }))} track={{ slug, title, level: level ?? null }} />;
  const name = levels.find((l) => l.id === level)?.name;
  return name ? <span>{name}{after}</span> : null;
}

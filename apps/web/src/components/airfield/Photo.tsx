import Image from "next/image";
import { Mixed } from "../final-project/Mixed";
import { AGL_IMAGES, type AglImage } from "./images";

/** A rendered 3D scene with numbered marks, and the list that explains them. */
export function AglPhoto({ name, caption, only }: { name: AglImage; caption?: string; only?: number[] }) {
  const image = AGL_IMAGES[name];
  if (!image) throw new Error(`AglPhoto: no such image: ${name}`);
  return (
    <figure className="lesson-widget my-8">
      <Image src={`/images/airfield/${name}.webp`} alt={image.alt} width={1600} height={900} sizes="(min-width: 768px) 720px, 100vw" className="h-auto w-full rounded-xl" />
      <figcaption className="mt-3 text-sm text-slate-700 dark:text-slate-300">
        <ol className="!my-0 grid !list-none gap-x-6 gap-y-1.5 !ps-0 sm:grid-cols-2">
          {image.pins.map((pin, i) =>
            only && !only.includes(i + 1) ? null : (
              <li key={pin} className="!my-0 flex gap-2">
                <span aria-hidden className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-amber-300 text-xs font-bold text-slate-900">
                  {i + 1}
                </span>
                <span>
                  <Mixed text={pin} />
                </span>
              </li>
            ),
          )}
        </ol>
        <p className="!mt-2 !mb-0 text-xs text-slate-600 dark:text-slate-400">{caption && <><Mixed text={caption} /> </>}הדמיה תלת־ממדית, לא תמונה מהשטח ולא בקנה מידה.</p>
      </figcaption>
    </figure>
  );
}

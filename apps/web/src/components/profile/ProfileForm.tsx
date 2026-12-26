"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { buttonClass, cn } from "@electricademy/ui";
import { Avatar } from "@/components/community/Avatar";
import { ErrorLine } from "@/components/community/parts";
import { field, quietButton } from "@/components/community/styles";
import { useAct } from "@/components/community/useAct";
import { saveProfile } from "@/lib/community/actions";
import { BIO_MAX, PICTURE_SIDE, profileHref } from "@/lib/community/profile";

/** The middle of the picture as a small square. Only its pixels are kept, without the place and time a camera adds. */
async function square(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = PICTURE_SIDE;
    const pen = canvas.getContext("2d")!;
    pen.fillStyle = "#fff";
    pen.fillRect(0, 0, PICTURE_SIDE, PICTURE_SIDE);
    // from a tall picture the upper part, where the face is
    pen.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 4, side, side, 0, 0, PICTURE_SIDE, PICTURE_SIDE);
    return await new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("no picture"))), "image/jpeg", 0.88));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function ProfileForm({ id, manager, name: savedName, bio: savedBio, picture: savedPicture }: { id: string; manager: boolean; name: string; bio: string; picture: string | null }) {
  const [name, setName] = useState(savedName);
  const [bio, setBio] = useState(savedBio);
  /** undefined = as it was; null = taken off. */
  const [picture, setPicture] = useState<{ blob: Blob; url: string } | null | undefined>(undefined);
  const [problem, setProblem] = useState("");
  const [saved, setSaved] = useState(false);
  const { busy, error, act } = useAct();
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => () => void (picture && URL.revokeObjectURL(picture.url)), [picture]);

  const shown = picture === undefined ? savedPicture : (picture?.url ?? null);
  const nameError = error?.reason === "name" ? error.error : null;
  const change = () => setSaved(false);

  async function save() {
    const form = new FormData();
    form.set("name", name);
    form.set("bio", bio);
    if (picture) form.set("picture", picture.blob, "picture.jpg");
    if (picture === null) form.set("remove", "1");
    if (!(await act(() => saveProfile(form)))) return;
    setPicture(undefined);
    setSaved(true);
  }

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className="flex flex-wrap items-center gap-4">
        <Avatar person={{ id, name: name || "?", manager, picture: shown }} className="size-20! text-2xl! [&_svg]:size-9" />
        <div className="flex flex-wrap gap-1">
          <button type="button" className={buttonClass("secondary")} onClick={() => file.current?.click()}>
            {shown ? "החלפת התמונה" : "הוספת תמונה"}
          </button>
          {shown && (
            <button
              type="button"
              className={quietButton}
              onClick={() => {
                setPicture(savedPicture ? null : undefined);
                change();
              }}
            >
              הסרה
            </button>
          )}
        </div>
        <input
          ref={file}
          type="file"
          accept="image/*"
          hidden
          aria-label="תמונה לפרופיל"
          onChange={async (e) => {
            const chosen = e.target.files?.[0];
            e.target.value = "";
            if (!chosen) return;
            setProblem("");
            change();
            try {
              const blob = await square(chosen);
              setPicture({ blob, url: URL.createObjectURL(blob) });
            } catch {
              setProblem("לא הצלחנו לפתוח את התמונה. אפשר לשמור אותה כ-JPG ולנסות שוב.");
            }
          }}
        />
        {problem && (
          <p role="alert" className="w-full text-sm font-semibold text-rose-700 dark:text-rose-300">
            {problem}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="profile-name" className="block font-bold">
          שם לתצוגה
        </label>
        <input
          id="profile-name"
          required
          value={name}
          maxLength={30}
          autoComplete="off"
          onChange={(e) => {
            setName(e.target.value);
            change();
          }}
          aria-invalid={nameError ? true : undefined}
          aria-describedby="profile-name-help"
          className={cn(field, "w-full max-w-sm")}
        />
        <p id="profile-name-help" className={cn("text-sm", nameError ? "font-semibold text-rose-700 dark:text-rose-300" : "text-slate-600 dark:text-slate-400")}>
          {nameError ?? "השם גלוי לכולם. אפשר כינוי, ולא חייבים שם מלא."}
        </p>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="profile-bio" className="block font-bold">
          כמה מילים עליך <span className="font-normal">(לא חובה)</span>
        </label>
        <textarea
          id="profile-bio"
          rows={4}
          value={bio}
          maxLength={BIO_MAX}
          onChange={(e) => {
            setBio(e.target.value);
            change();
          }}
          aria-describedby="profile-bio-help"
          className={cn(field, "h-auto! w-full py-2")}
        />
        <p id="profile-bio-help" className="text-sm text-slate-600 dark:text-slate-400">
          למשל במה עוסקים או מה לומדים. הטקסט גלוי לכולם, ולכן כדאי לא לכתוב טלפון או כתובת. {bio.length}/{BIO_MAX}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy} className={buttonClass("primary")}>
          {busy ? "שומר..." : "שמירה"}
        </button>
        {savedName && (
          <Link href={profileHref(id)} className={buttonClass("ghost")}>
            לעמוד הפרופיל ←
          </Link>
        )}
        <p role="status" className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
          {saved && "הפרופיל נשמר."}
        </p>
      </div>
      {!nameError && <ErrorLine error={error} />}
    </form>
  );
}

import "server-only";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { canManage } from "./session";

/** For anyone but the site's managers the page does not exist. */
export async function managersOnly(): Promise<void> {
  if (!(await canManage())) notFound();
}

/** The page's title, which only managers get, so that a 404 does not tell what is there. */
export const adminMetadata = (title: string) => async (): Promise<Metadata> => ((await canManage()) ? { title, robots: { index: false } } : {});

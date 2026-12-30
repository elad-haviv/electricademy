import type { MetadataRoute } from "next";

/**
 * The license-exam bank is for signed-in members (see "Content protection" in docs/ARCHITECTURE.md):
 * crawlers keep away from its pages and from the API. The /license-exam landing page stays indexable.
 * The course apps under /course-app are for subscribers; their landing pages under /courses stay indexable.
 * /sim-app holds the bare simulators that the pages under /simulators show in a frame.
 * /videos has the films of the lessons, for whoever may read the lesson.
 * The pages also send noindex, for crawlers that ignore robots.txt but honour meta tags.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/course-app/", "/sim-app/", "/videos/", "/license-exam/exam", "/license-exam/practice", "/license-exam/browse", "/license-exam/q/"],
      },
    ],
  };
}

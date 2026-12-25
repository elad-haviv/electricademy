import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const config = [
  ...nextVitals,
  ...nextTs,
  {
    // the repository's version of the content, without what the owner changed on the site
    files: ["src/app/**", "src/components/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@electricademy/content",
              importNames: ["TRACKS", "getTrack", "getModule", "getLesson", "listArticles", "getArticle"],
              message: "Read content through @/lib/edits/catalog, which adds what the owner changed on the site.",
            },
          ],
        },
      ],
    },
  },
  { ignores: [".next/**", "next-env.d.ts", "public/**"] },
];

export default config;

# Syllabi of the tracks being written

The modules and lessons are in `packages/content/src/syllabi.ts`. A lesson with no MDX file is shown as "בקרוב" with its `summary`. To write one, add `content/lessons/<track>/<module>/<lesson>.mdx` with the same title; it is then public with its track, so give the lesson `public: false` until it is approved. Lessons that exist keep their address: progress is saved by path.

| Track | Based on | Not verified yet |
| --- | --- | --- |
| basics | The proposed syllabus of 24.12.2026: 20 chapters, shown as `chapter` headings inside five modules | Chapters 1, 8, 10, 14, 18, 19 need an electrician's or engineer's review |
| bagrut | Exam 845381 as described in the 2025 circular of the ministry's supervisor: DC and capacitors, AC and three-phase, digital systems | The circular was read only through search results. Is magnetism still examined? |
| technician | [MAHAT curriculum, electrical engineering](https://www.gov.il/BlobFolder/generalpage/megamaid-2510/he/mahat_megamot_ogdanim_2023_electrical-engineering.pdf), read in full text. Mathematics, physics, English, drawing and labs are left out | The list of external exams comes from college pages |
| academic | Course descriptions of the Technion, Illinois (ECE 476), Purdue and Baylor | Read through search results |
| licensing | [Exam procedure, 17.2.2026](https://www.gov.il/BlobFolder/generalpage/electric-exams/he/prof-licensure_electricians_electrician-exam-procedure.pdf), question bank 8.1, and the regulations in `content/legislation` | Question counts by topic come from our keyword classification |
| professionals | Published courses of the engineers' association and the needs of the field | No official curriculum exists; the scope is our proposal |

export interface ContentEdit {
  key: string;
  value: unknown;
  base: unknown;
  draft: unknown;
  draftBase: unknown;
  revision: number;
  updatedAt: Date;
}

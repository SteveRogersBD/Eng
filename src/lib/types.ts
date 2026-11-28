export type Role = "USER" | "ADMIN";
export type User = {
  id: string;
  email: string;
  name: string;
  role: Role;
  active: boolean;
  createdAt: string;
};
export type Account = User & { passwordHash: string };
export type PaperInput = {
  title: string;
  abstract: string;
  authors: string[];
  keywords: string[];
  publicationDate: string;
};
export type Paper = PaperInput & {
  id: string;
  ownerId: string;
  ownerName: string;
  fileSize: number;
  createdAt: string;
  updatedAt: string;
};
export type PaperFile = Paper & { fileKey: string; fileSha256: string };
export type Upload = {
  id: string;
  ownerId: string;
  stagingKey: string;
  finalKey: string;
  expectedSize: number;
  expectedSha256: string;
  expiresAt: Date;
  completed: boolean;
  paperId: string | null;
};
export type Search = {
  q: string;
  page: number;
  sort: "newest" | "oldest" | "title";
  mine: boolean;
};
export type PaperPage = {
  papers: Paper[];
  total: number;
  page: number;
  pageSize: number;
};

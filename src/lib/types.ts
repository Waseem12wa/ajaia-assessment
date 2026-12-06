export type Role = "editor" | "viewer";

export interface User { id: string; email: string; name: string }

export interface Doc {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
  sourceName?: string | null;
}

export interface Share { docId: string; userId: string; role: Role }

export interface ShareWithUser extends Share { email: string; name: string }

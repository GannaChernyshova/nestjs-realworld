import {
  Article,
  ArticleFavorite,
  ArticleTag,
  FollowerUser,
  Tag,
  User,
} from '../generated/prisma/client';
import { ProfileDTO, toProfileDTO } from '../profiles/profile.dto';

export interface ArticleDTO {
  tagList: string[];
  title: string;
  slug: string;
  description: string;
  body: string;
  author: ProfileDTO;
  favorited: boolean;
  favoritesCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface SingleArticleResponse {
  article: ArticleDTO;
}

export interface MultipleArticlesResponse {
  articles: ArticleDTO[];
  articlesCount: number;
}

/** Body of POST /api/articles. Not validated, as in the original. */
export interface NewArticleDTO {
  title: string;
  description: string;
  body: string;
  tagList: string[];
}

/** Body of PUT /api/articles/:slug. Not validated, as in the original. */
export interface UpdateArticleDTO {
  title?: string;
  description?: string;
  body?: string;
}

export type ArticleWithRelations = Article & {
  favoredUsers: (ArticleFavorite & { user: User })[];
  tags: (ArticleTag & { tag: Tag })[];
  author: User & { following: FollowerUser[] };
};

/** Relations every article response needs. */
export const articleInclude = {
  favoredUsers: { include: { user: true } },
  tags: { include: { tag: true } },
  author: { include: { following: true } },
} as const;

// Field order matches the original responses (tagList first).
export function toArticleDTO(
  article: ArticleWithRelations,
  currentUser: User | null,
): ArticleDTO {
  return {
    tagList: article.tags.map((t) => t.tag.name).sort(),
    title: article.title,
    slug: article.slug,
    description: article.description,
    body: article.body,
    author: toProfileDTO(article.author, currentUser),
    favorited: article.favoredUsers.some((u) => u.userId === currentUser?.id),
    favoritesCount: article.favoredUsers.length,
    createdAt: article.createdAt,
    updatedAt: article.updatedAt,
  };
}

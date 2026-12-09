import slugify from 'slugify';
import { PrismaClient, User } from '../generated/prisma/client';
import { badRequest } from '../http/errors';
import { PagedQuery } from '../pagination';
import {
  articleInclude,
  NewArticleDTO,
  toArticleDTO,
  UpdateArticleDTO,
} from './article.dto';

export interface ArticlesListQuery extends PagedQuery {
  /** Filter by author (username); matches part of the name */
  author?: string;
  /** Filter by favorites of a user (username) */
  favorited?: string;
  /** Filter by tag */
  tag?: string;
}

export class ArticlesService {
  constructor(private readonly prisma: PrismaClient) {}

  limit(query: PagedQuery) {
    const max = 20;
    return Math.min(query.limit ?? max, max);
  }

  async list(query: ArticlesListQuery, currentUser: User | null = null) {
    const where = {
      ...(query.author && {
        author: { name: { contains: query.author } },
      }),
      ...(query.tag && {
        tags: { some: { tag: { name: query.tag } } },
      }),
      ...(query.favorited && {
        favoredUsers: { some: { user: { name: query.favorited } } },
      }),
    };

    const [items, count] = await this.prisma.$transaction([
      this.prisma.article.findMany({
        where,
        orderBy: { id: 'desc' },
        take: this.limit(query),
        skip: query.offset,
        include: articleInclude,
      }),
      this.prisma.article.count({ where }),
    ]);

    return [items.map((a) => toArticleDTO(a, currentUser)), +count] as const;
  }

  async feed(query: PagedQuery, currentUser: User) {
    const where = {
      author: { following: { some: { followerId: currentUser.id } } },
    };

    const [items, count] = await this.prisma.$transaction([
      this.prisma.article.findMany({
        where,
        orderBy: { id: 'desc' },
        take: this.limit(query),
        skip: query.offset,
        include: articleInclude,
      }),
      this.prisma.article.count({ where }),
    ]);

    return [items.map((a) => toArticleDTO(a, currentUser)), +count] as const;
  }

  async get(slug: string, currentUser: User | null = null) {
    const article = await this.prisma.article.findUniqueOrThrow({
      where: { slug },
      include: articleInclude,
    });

    return toArticleDTO(article, currentUser);
  }

  async create(dto: NewArticleDTO, currentUser: User) {
    if (
      (await this.prisma.article.count({
        where: {
          slug: slugify(dto.title, { lower: true }),
        },
      })) > 0
    ) {
      throw badRequest('Article with same title already exist');
    }

    const createdArticle = await this.prisma.article.create({
      data: {
        title: dto.title,
        slug: slugify(dto.title, { lower: true }),
        description: dto.description,
        body: dto.body,
        authorId: currentUser.id,
      },
    });

    // tagList has no default: a request without it fails here, after the
    // article row was created (preserved original behavior).
    for (const name of dto.tagList) {
      await this.prisma.tag.upsert({
        where: { name },
        create: { name },
        update: {},
      });
    }

    const allTags = await this.prisma.tag.findMany({
      where: { name: { in: dto.tagList } },
    });

    const updatedArticle = await this.prisma.article.update({
      where: { id: createdArticle.id },
      data: {
        tags: {
          createMany: {
            data: allTags.map((tag) => ({ tagId: tag.id })),
          },
        },
      },
      include: articleInclude,
    });

    return toArticleDTO(updatedArticle, currentUser);
  }

  async update(slug: string, dto: UpdateArticleDTO, currentUser: User) {
    const article = await this.prisma.article.findUniqueOrThrow({
      where: { slug },
      include: {
        author: true,
      },
    });

    if (article.author.id !== currentUser.id) {
      throw badRequest('You cannot edit article from other authors');
    }

    const updatedArticle = await this.prisma.article.update({
      where: { slug },
      include: articleInclude,
      data: {
        title: dto.title ?? article.title,
        description: dto.description ?? article.description,
        body: dto.body ?? article.body,
      },
    });

    return toArticleDTO(updatedArticle, currentUser);
  }

  async delete(slug: string, currentUser: User) {
    const article = await this.prisma.article.findUniqueOrThrow({
      where: { slug },
      include: {
        author: true,
      },
    });

    if (article.author.id !== currentUser.id) {
      throw badRequest('You cannot edit article from other authors');
    }

    await this.prisma.article.delete({
      where: { slug },
    });
  }

  async favorite(slug: string, favorite: boolean, currentUser: User) {
    const article = await this.prisma.article.findUniqueOrThrow({
      where: { slug },
      include: articleInclude,
    });

    if (
      favorite &&
      article.favoredUsers.some((u) => u.user.id === currentUser.id)
    ) {
      return toArticleDTO(article, currentUser);
    }

    if (
      !favorite &&
      !article.favoredUsers.some((u) => u.user.id === currentUser.id)
    ) {
      return toArticleDTO(article, currentUser);
    }

    const updatedArticle = await this.prisma.article.update({
      where: { slug },
      data: {
        favoredUsers: {
          ...(favorite && {
            create: {
              userId: currentUser.id,
            },
          }),
          ...(!favorite && {
            delete: {
              articleId_userId: {
                articleId: article.id,
                userId: currentUser.id,
              },
            },
          }),
        },
      },
      include: articleInclude,
    });

    return toArticleDTO(updatedArticle, currentUser);
  }
}

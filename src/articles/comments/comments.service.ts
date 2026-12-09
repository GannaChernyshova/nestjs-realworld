import { PrismaClient, User } from '../../generated/prisma/client';
import { badRequest } from '../../http/errors';
import { NewCommentDTO, toCommentDTO } from './comment.dto';

export class CommentsService {
  constructor(private readonly prisma: PrismaClient) {}

  async list(slug: string, currentUser: User | null = null) {
    const article = await this.prisma.article.findUniqueOrThrow({
      where: { slug },
    });

    const comments = await this.prisma.comment.findMany({
      where: { article },
      orderBy: { id: 'desc' },
      include: { author: { include: { following: true } } },
    });

    return comments.map((c) => toCommentDTO(c, currentUser));
  }

  async create(slug: string, dto: NewCommentDTO, currentUser: User) {
    const article = await this.prisma.article.findUniqueOrThrow({
      where: { slug },
    });

    const comment = await this.prisma.comment.create({
      data: {
        body: dto.body,
        articleId: article.id,
        authorId: currentUser.id,
      },
      include: { author: { include: { following: true } } },
    });

    return toCommentDTO(comment, currentUser);
  }

  async delete(slug: string, commentId: number, currentUser: User) {
    const article = await this.prisma.article.findUniqueOrThrow({
      where: { slug },
    });

    const comment = await this.prisma.comment.findUniqueOrThrow({
      where: {
        id: commentId,
      },
    });

    if (article.id !== comment.articleId) {
      throw badRequest('Comment not found');
    }

    if (
      article.authorId !== currentUser.id &&
      comment.authorId !== currentUser.id
    ) {
      throw badRequest('You cannot delete comment of different user');
    }

    await this.prisma.comment.delete({ where: { id: commentId } });
  }
}

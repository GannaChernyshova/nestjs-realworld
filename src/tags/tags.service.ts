import { PrismaClient } from '../generated/prisma/client';

export class TagsService {
  constructor(private readonly prisma: PrismaClient) {}

  async list() {
    return (await this.prisma.tag.findMany({ orderBy: { name: 'asc' } })).map(
      (t) => t.name,
    );
  }
}

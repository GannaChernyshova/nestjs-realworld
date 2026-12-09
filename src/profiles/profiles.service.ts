import { PrismaClient, User } from '../generated/prisma/client';
import { badRequest } from '../http/errors';
import { toProfileDTO } from './profile.dto';

export class ProfilesService {
  constructor(private readonly prisma: PrismaClient) {}

  async get(username: string, currentUser: User | null = null) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { name: username },
      include: { following: true },
    });
    return toProfileDTO(user, currentUser);
  }

  async follow(username: string, follow: boolean, currentUser: User) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { name: username },
      include: { following: true },
    });

    if (user.id === currentUser.id) {
      throw badRequest('Cannot follow yourself');
    }

    if (follow && user.following.some((u) => u.followerId === currentUser.id)) {
      return toProfileDTO(user, currentUser);
    }

    if (
      !follow &&
      !user.following.some((u) => u.followerId === currentUser.id)
    ) {
      return toProfileDTO(user, currentUser);
    }

    const updatedUser = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        following: {
          ...(follow && {
            create: {
              followerId: currentUser.id,
            },
          }),
          ...(!follow && {
            delete: {
              followerId_followingId: {
                followerId: currentUser.id,
                followingId: user.id,
              },
            },
          }),
        },
      },
      include: { following: true },
    });

    return toProfileDTO(updatedUser, currentUser);
  }
}

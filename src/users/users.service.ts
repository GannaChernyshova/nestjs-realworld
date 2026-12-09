import { hash } from 'argon2';
import { PrismaClient } from '../generated/prisma/client';
import { badRequest } from '../http/errors';

/** Body of POST /api/users. Not validated, as in the original. */
export interface NewUserDTO {
  email: string;
  username: string;
  password: string;
}

export class UsersService {
  constructor(private readonly prisma: PrismaClient) {}

  public async register(dto: NewUserDTO) {
    if ((await this.prisma.user.count({ where: { email: dto.email } })) > 0) {
      throw badRequest('This email is already used');
    }

    return await this.prisma.user.create({
      data: {
        name: dto.username,
        email: dto.email,
        password: await hash(dto.password),
      },
    });
  }
}

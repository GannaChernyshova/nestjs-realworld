import { verify } from 'argon2';
import jwt from 'jsonwebtoken';
import { PrismaClient, User } from '../generated/prisma/client';
import { toUserDTO } from '../user/user.dto';

export class AuthService {
  constructor(private readonly prisma: PrismaClient) {}

  public async validateUser(email: string, password: string) {
    const user = await this.prisma.user.findFirst({ where: { email } });

    if (!user?.password) {
      return null;
    }

    if (!(await verify(user.password, password))) {
      return null;
    }

    return user;
  }

  public async getUserWithToken(user: User) {
    return toUserDTO(
      user,
      jwt.sign(
        { username: user.name, sub: user.id },
        process.env.JWT_SECRET as string,
        { expiresIn: '7d' },
      ),
    );
  }
}

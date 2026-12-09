import { User } from '../generated/prisma/client';

export interface UserDTO {
  username: string;
  email: string;
  bio: string;
  image: string;
  token: string;
}

export interface UserResponse {
  user: UserDTO;
}

/** Body of PUT /api/user. Not validated, as in the original. */
export interface UpdateUserDTO {
  username?: string;
  email?: string;
  bio?: string;
  image?: string;
}

export function toUserDTO(user: User, token: string): UserDTO {
  return {
    username: user.name,
    email: user.email,
    bio: user.bio || '',
    image: user.image || '',
    token,
  };
}

import { FollowerUser, User } from '../generated/prisma/client';

export interface ProfileDTO {
  username: string;
  bio: string | null;
  image: string | null;
  following: boolean;
}

export interface ProfileResponse {
  profile: ProfileDTO;
}

export function toProfileDTO(
  user: User & { following: FollowerUser[] },
  currentUser: User | null,
): ProfileDTO {
  return {
    username: user.name,
    bio: user.bio,
    image: user.image,
    following:
      currentUser != null &&
      user.following.some((follower) => follower.followerId === currentUser.id),
  };
}

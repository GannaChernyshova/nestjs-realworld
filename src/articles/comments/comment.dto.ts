import { Comment, FollowerUser, User } from '../../generated/prisma/client';
import { ProfileDTO, toProfileDTO } from '../../profiles/profile.dto';

export interface CommentDTO {
  id: number;
  body: string;
  author: ProfileDTO;
  createdAt: Date;
  updatedAt: Date;
}

/** Body of POST /api/articles/:slug/comments. Not validated, as in the original. */
export interface NewCommentDTO {
  body: string;
}

export interface SingleCommentResponse {
  comment: CommentDTO;
}

export interface MultipleCommentsResponse {
  comments: CommentDTO[];
}

export function toCommentDTO(
  comment: Comment & { author: User & { following: FollowerUser[] } },
  currentUser: User | null,
): CommentDTO {
  return {
    id: comment.id,
    body: comment.body,
    author: toProfileDTO(comment.author, currentUser),
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
  };
}

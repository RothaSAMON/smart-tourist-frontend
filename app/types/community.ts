export interface CommunityAuthor {
  id: string
  name: string
  avatarUrl: string
  badge?: string
  province?: string
}

export interface CommunityComment {
  id: string
  authorName: string
  authorAvatar: string
  content: string
  createdAt: string
}

export interface CommunityMoment {
  id: string
  author: CommunityAuthor
  title: string
  content: string
  province: string
  tags: string[]
  images: string[]
  createdAt: string
  visibility: 'public' | 'followers'
  likesCount: number
  isLiked?: boolean
  isBookmarked?: boolean
  comments: CommunityComment[]
}

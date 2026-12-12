import type { ApiPaginationLinks, ApiPaginationMeta } from '@/types/attraction-api'

export interface ApiPostAuthor {
  id: number
  name: string
  profile_path?: string | null
  profile_url?: string | null
  avatar_url?: string | null
}

export interface ApiPostProvince {
  id: number
  name: string
}

export interface ApiPostAttraction {
  id: number
  name: string
}

export interface ApiPostComment {
  id: number
  post_id?: number
  user_id?: number
  author?: ApiPostAuthor | null
  user?: ApiPostAuthor | null
  body?: string
  content?: string
  created_at?: string | null
  updated_at?: string | null
}

export interface ApiPost {
  id: number
  user_id: number
  author?: ApiPostAuthor | null
  province_id?: number | null
  province?: ApiPostProvince | null
  attraction_id?: number | null
  attraction?: ApiPostAttraction | null
  caption: string
  hashtags?: string[]
  images?: string[]
  image_urls?: string[]
  likes_count: number
  comments_count: number
  is_liked?: boolean
  status?: string
  comments?: ApiPostComment[]
  created_at?: string | null
  updated_at?: string | null
}

export interface ApiPostsListResponse {
  data: ApiPost[]
  links?: ApiPaginationLinks
  meta?: ApiPaginationMeta
}

export interface ApiPostDetailResponse {
  data: ApiPost
}

export interface ApiPostCommentsResponse {
  data: ApiPostComment[]
  links?: ApiPaginationLinks
  meta?: ApiPaginationMeta
}

export interface ApiPostCommentDetailResponse {
  data: ApiPostComment
}

export interface ApiToggleLikeResponse {
  liked?: boolean
  likes_count?: number
  data?: {
    liked: boolean
    likes_count: number
  }
}

export interface FetchPostsParams {
  page?: number
  per_page?: number
  hashtag?: string
  province_id?: number | string
  attraction_id?: number | string
  user_id?: number | string
  search?: string
}

export interface PostMutationPayload {
  caption: string
  hashtags?: string[]
  province_id?: number | string | null
  attraction_id?: number | string | null
  status?: string
  images?: File[]
}

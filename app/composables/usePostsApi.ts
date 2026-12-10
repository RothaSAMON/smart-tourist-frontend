import type {
  ApiPost,
  ApiPostComment,
  ApiPostCommentDetailResponse,
  ApiPostCommentsResponse,
  ApiPostDetailResponse,
  ApiPostsListResponse,
  ApiToggleLikeResponse,
  FetchPostsParams,
  PostMutationPayload,
} from '@/types/post-api'

export function getPostImages(post: ApiPost | null | undefined): string[] {
  if (!post) return []
  if (Array.isArray(post.image_urls) && post.image_urls.length > 0) {
    return Array.from(
      new Set(
        post.image_urls
          .filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
          .map((u) => u.trim()),
      ),
    )
  }
  return []
}

export function usePostsApi() {
  const config = useRuntimeConfig()
  const { accessToken, tokenType } = useAuth()

  function getApiBase() {
    return String(config.public.apiBase || '').replace(/\/+$/, '')
  }

  function getAuthHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    }
    if (accessToken.value) {
      headers.Authorization = `${tokenType.value || 'Bearer'} ${accessToken.value}`
    }
    return headers
  }

  function getJsonHeaders(): Record<string, string> {
    return {
      ...getAuthHeaders(),
      'Content-Type': 'application/json',
    }
  }

  function buildFormData(payload: PostMutationPayload, isUpdate = false): FormData {
    const fd = new FormData()
    if (isUpdate) {
      fd.append('_method', 'PUT')
    }
    fd.append('caption', payload.caption.trim())

    if (
      payload.province_id !== undefined &&
      payload.province_id !== null &&
      String(payload.province_id).trim() !== ''
    ) {
      fd.append('province_id', String(payload.province_id))
    }

    if (
      payload.attraction_id !== undefined &&
      payload.attraction_id !== null &&
      String(payload.attraction_id).trim() !== ''
    ) {
      fd.append('attraction_id', String(payload.attraction_id))
    }

    if (payload.status && payload.status.trim() !== '') {
      fd.append('status', payload.status.trim())
    }

    if (Array.isArray(payload.hashtags) && payload.hashtags.length > 0) {
      for (const rawTag of payload.hashtags) {
        const cleaned = rawTag.trim().replace(/^#/, '')
        if (cleaned) {
          fd.append('hashtags[]', cleaned)
        }
      }
    }

    if (Array.isArray(payload.images) && payload.images.length > 0) {
      for (const file of payload.images) {
        fd.append('images[]', file)
      }
    }

    return fd
  }

  async function fetchPosts(params: FetchPostsParams = {}) {
    const query: Record<string, string | number> = {}
    if (params.page) query.page = params.page
    if (params.per_page) query.per_page = params.per_page
    if (params.hashtag?.trim()) query.hashtag = params.hashtag.trim().replace(/^#/, '')
    if (params.province_id) query.province_id = params.province_id
    if (params.attraction_id) query.attraction_id = params.attraction_id
    if (params.user_id) query.user_id = params.user_id
    if (params.search?.trim()) query.search = params.search.trim()

    const response = await $fetch<ApiPostsListResponse>(
      `${getApiBase()}/posts`,
      {
        method: 'GET',
        headers: getAuthHeaders(),
        query,
      },
    )

    return {
      items: Array.isArray(response?.data) ? response.data : [],
      meta: response?.meta ?? null,
      links: response?.links ?? null,
    }
  }

  async function fetchPostById(id: string | number): Promise<ApiPost | null> {
    const response = await $fetch<ApiPostDetailResponse>(
      `${getApiBase()}/posts/${id}`,
      {
        method: 'GET',
        headers: getAuthHeaders(),
      },
    )
    return response?.data ?? null
  }

  async function fetchPostComments(
    postId: string | number,
  ): Promise<ApiPostComment[]> {
    const response = await $fetch<ApiPostCommentsResponse | ApiPostComment[]>(
      `${getApiBase()}/posts/${postId}/comments`,
      {
        method: 'GET',
        headers: getAuthHeaders(),
      },
    )
    if (Array.isArray(response)) return response
    return Array.isArray(response?.data) ? response.data : []
  }

  async function createPost(payload: PostMutationPayload): Promise<ApiPost> {
    const response = await $fetch<ApiPostDetailResponse | ApiPost>(
      `${getApiBase()}/posts`,
      {
        method: 'POST',
        headers: getAuthHeaders(),
        body: buildFormData(payload, false),
      },
    )
    return 'data' in response && response.data ? response.data : (response as ApiPost)
  }

  async function updatePost(
    id: string | number,
    payload: PostMutationPayload,
  ): Promise<ApiPost> {
    const response = await $fetch<ApiPostDetailResponse | ApiPost>(
      `${getApiBase()}/posts/${id}`,
      {
        method: 'POST',
        headers: getAuthHeaders(),
        body: buildFormData(payload, true),
      },
    )
    return 'data' in response && response.data ? response.data : (response as ApiPost)
  }

  async function deletePost(id: string | number): Promise<void> {
    await $fetch(`${getApiBase()}/posts/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    })
  }

  async function togglePostLike(
    id: string | number,
  ): Promise<{ liked: boolean; likes_count: number }> {
    const response = await $fetch<ApiToggleLikeResponse>(
      `${getApiBase()}/posts/${id}/like`,
      {
        method: 'POST',
        headers: getAuthHeaders(),
      },
    )
    const inner = response?.data ?? response
    return {
      liked: Boolean(inner?.liked),
      likes_count: Number(inner?.likes_count ?? 0),
    }
  }

  async function addPostComment(
    postId: string | number,
    body: string,
  ): Promise<ApiPostComment> {
    const response = await $fetch<ApiPostCommentDetailResponse | ApiPostComment>(
      `${getApiBase()}/posts/${postId}/comments`,
      {
        method: 'POST',
        headers: getJsonHeaders(),
        body: { body: body.trim() },
      },
    )
    return 'data' in response && response.data
      ? response.data
      : (response as ApiPostComment)
  }

  async function deletePostComment(
    postId: string | number,
    commentId: string | number,
  ): Promise<void> {
    await $fetch(`${getApiBase()}/posts/${postId}/comments/${commentId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    })
  }

  return {
    fetchPosts,
    fetchPostById,
    fetchPostComments,
    createPost,
    updatePost,
    deletePost,
    togglePostLike,
    addPostComment,
    deletePostComment,
  }
}

/**
 * Payload-First Security Rule Specification Tests for Noor (Yalla Salli)
 * Covers the Dirty Dozen adversarial cases documented in security_spec.md.
 */

export interface SecurityTestCase {
  name: string;
  operation: 'create' | 'update' | 'delete' | 'get' | 'list';
  path: string;
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    name: '01_non_admin_publish_video',
    operation: 'create',
    path: '/noorVideos/vid_test_01',
    auth: { uid: 'user_123', email: 'visitor@example.com', email_verified: true },
    payload: { id: 'vid_test_01', title: 'اختبار غير مصرح' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '02_unverified_admin_email_spoof',
    operation: 'create',
    path: '/noorVideos/vid_test_02',
    auth: { uid: 'spoof_123', email: 'ywsfmhmdalfrjany848@gmail.com', email_verified: false },
    payload: { id: 'vid_test_02', title: 'محاولة انتحال بريد' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '03_shadow_field_injection',
    operation: 'update',
    path: '/noorVideos/vid_pub_01',
    auth: { uid: 'admin_1', email: 'ywsfmhmdalfrjany848@gmail.com', email_verified: true },
    payload: { isVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '04_hidden_video_scraping',
    operation: 'get',
    path: '/noorVideos/vid_hidden_01',
    auth: { uid: 'user_123', email: 'visitor@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '05_fake_like_counter_inflation',
    operation: 'update',
    path: '/noorVideos/vid_pub_01',
    auth: { uid: 'user_123', email: 'visitor@example.com', email_verified: true },
    payload: { likesCount: 9999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '06_mismatched_like_uid',
    operation: 'create',
    path: '/noorVideos/vid_pub_01/likes/other_uid',
    auth: { uid: 'user_123', email: 'visitor@example.com', email_verified: true },
    payload: { userId: 'other_uid', videoId: 'vid_pub_01' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '07_comment_containing_url',
    operation: 'create',
    path: '/noorVideos/vid_pub_01/comments/c_spam',
    auth: { uid: 'user_123', email: 'visitor@example.com', email_verified: true },
    payload: {
      id: 'c_spam',
      videoId: 'vid_pub_01',
      authorUid: 'user_123',
      authorName: 'زائر',
      text: 'زوروا موقعنا https://spam.example',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '08_delete_other_user_comment',
    operation: 'delete',
    path: '/noorVideos/vid_pub_01/comments/c_other_user',
    auth: { uid: 'user_123', email: 'visitor@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '09_comment_author_spoofing',
    operation: 'create',
    path: '/noorVideos/vid_pub_01/comments/c_spoof',
    auth: { uid: 'user_123', email: 'visitor@example.com', email_verified: true },
    payload: {
      id: 'c_spoof',
      videoId: 'vid_pub_01',
      authorUid: 'user_999',
      authorName: 'منتحل',
      text: 'جزاكم الله خيرا',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10_read_other_user_saved_videos',
    operation: 'list',
    path: '/users/user_999/savedNoorVideos',
    auth: { uid: 'user_123', email: 'visitor@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11_oversized_id_poisoning',
    operation: 'create',
    path: `/noorVideos/${'x'.repeat(200)}`,
    auth: { uid: 'admin_1', email: 'ywsfmhmdalfrjany848@gmail.com', email_verified: true },
    payload: { id: 'x'.repeat(200), title: 'اختبار' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12_client_timestamp_spoofing',
    operation: 'create',
    path: '/users/user_123/savedNoorVideos/vid_pub_01',
    auth: { uid: 'user_123', email: 'visitor@example.com', email_verified: true },
    payload: {
      videoId: 'vid_pub_01',
      userId: 'user_123',
      title: 'مقطع',
      description: '',
      coverUrl: '',
      videoUrl: '/api/noor/media/test.mp4',
      storageFile: 'test.mp4',
      savedAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '13_cross_user_jannah_state_write',
    operation: 'create',
    path: '/users/user_999/jannahState/state',
    auth: { uid: 'user_123', email: 'visitor@example.com', email_verified: true },
    payload: {
      userId: 'user_999',
      inviteCode: 'ys1234',
      hasanat: 999999,
      friendInvitesCount: 50,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '14_dynamic_link_creator_spoofing',
    operation: 'create',
    path: '/noorDynamicLinks/c67pL3aZp2s',
    auth: { uid: 'user_123', email: 'visitor@example.com', email_verified: true },
    payload: {
      videoId: 'c67pL3aZp2s',
      title: 'مقطع نور',
      sheikhName: 'يوسف القط',
      channelTitle: 'Yousef Elkott',
      thumbnailUrl: 'https://i.ytimg.com/vi/c67pL3aZp2s/hqdefault.jpg',
      deepLinkUrl: 'https://yalasally.app/noor/c67pL3aZp2s',
      createdByUid: 'user_999',
    },
    expected: 'PERMISSION_DENIED',
  },
];

/* 云端照片同步（可选）。
 *
 * 什么都不填，页面和没有这个文件时完全一样：上传的照片只在本次打开期间可见。
 * 想让「一个人上传、所有人都能看到」，按 README「云端同步」一节做：
 *   1) 在 Supabase 里跑 tools/cloud_schema.sql
 *   2) 把项目的 URL 和 anon key 填到下面，tree 填一个别人猜不到的暗号
 *
 * 安全边界：anon key 和 tree 暗号都会出现在页面源码里，所以拿到这个网址的人
 * 都能往这棵树上挂图。暗号只用来隔离不同的树（每棵树一个暗号）。
 */
window.CLOUD_CONFIG = {
  url: '',        // 形如 https://xxxxxxxxxxxx.supabase.co
  anonKey: '',    // Project Settings → API → anon public
  tree: '',       // 这棵树的暗号，建议 20 位以上随机字符
  table: 'photos',
  bucket: 'tree',
};

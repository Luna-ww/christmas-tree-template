/* 云端照片同步。前置文件 src/cloud-config.js 填好 url / anonKey / tree 才启用。
 *
 * 只用浏览器自带的 fetch，不引入任何 SDK；云端不可用时所有函数抛错，
 * 调用方（polaroid.js）会退回「只在本次打开期间可见」的本地行为。
 */
(function () {
  'use strict';

  const cfg = window.CLOUD_CONFIG || {};
  const base = String(cfg.url || '').replace(/\/+$/, '');
  const table = cfg.table || 'photos';
  const bucket = cfg.bucket || 'tree';
  const enabled = !!(base && cfg.anonKey && cfg.tree);

  const MAX_EDGE = 1600;              // 长边上限，像素
  const MAX_BYTES = 900 * 1024;       // 压缩后的体积上限，后端另有 1 MB 硬限制

  const headers = (extra) => Object.assign({
    apikey: cfg.anonKey,
    Authorization: 'Bearer ' + cfg.anonKey,
    'x-tree': cfg.tree,               // 后端按这个暗号隔离不同的树
  }, extra);

  const publicUrl = (path) => base + '/storage/v1/object/public/' + bucket + '/' + path;

  const pause = (i) => new Promise(resolve => setTimeout(resolve, 700 * (i + 1)));

  /* 网络抖动或服务端临时错误时最多试三次。
   * duplicated 为真时，「路径已存在」也算成功：上一次其实成功了，只是回应丢了。 */
  async function retry(what, run, duplicated) {
    let last;
    for (let i = 0; i < 3; i++) {
      let res;
      try {
        res = await run();
      } catch (err) {
        last = err;
        if (i < 2) { await pause(i); continue; }
        throw err;
      }
      if (res.ok) return res;
      const text = await res.text();
      if (duplicated && /already exists|duplicate key/i.test(text)) return null;
      last = new Error(what + '（HTTP ' + res.status + '）' + text.slice(0, 160));
      if (i < 2 && (res.status >= 500 || res.status === 429)) { await pause(i); continue; }
      throw last;
    }
    throw last;
  }

  /** 读出这棵树上已有的照片，按上传时间从早到晚。 */
  async function list() {
    const res = await retry('读取云端照片失败', () => fetch(base + '/rest/v1/' + table +
      '?select=path,caption,created_at&order=created_at.asc&limit=100', { headers: headers() }));
    return res.json();
  }

  /** 上传一张图并登记，返回 { path, src, caption }。 */
  async function publish(file, caption) {
    const blob = await shrink(file);
    const path = cfg.tree + '/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + '.jpg';
    await retry('上传图片失败', () => fetch(base + '/storage/v1/object/' + bucket + '/' + path, {
      method: 'POST',
      headers: headers({ 'Content-Type': 'image/jpeg', 'x-upsert': 'false' }),
      body: blob,
    }), true);
    await retry('登记照片失败', () => fetch(base + '/rest/v1/' + table, {
      method: 'POST',
      headers: headers({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
      body: JSON.stringify({ tree: cfg.tree, path, caption: String(caption || '').slice(0, 40) }),
    }), true);
    return { path, src: publicUrl(path), caption };
  }

  /** 画到画布上重编码：长边不超过 1600、体积不超过 900 KB。 */
  function shrink(file) {
    return new Promise((resolve, reject) => {
      if (!/^image\//.test(file.type)) return reject(new Error('只能上传图片'));
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';       // JPEG 没有透明通道，透明区域压成白底
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        let quality = .84;
        const emit = () => canvas.toBlob(blob => {
          if (!blob) return reject(new Error('图片处理失败'));
          if (blob.size <= MAX_BYTES || quality <= .5) return resolve(blob);
          quality -= .12;
          emit();
        }, 'image/jpeg', quality);
        emit();
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('图片读取失败')); };
      img.src = url;
    });
  }

  window.TreeCloud = { enabled, list, publish, publicUrl };
})();

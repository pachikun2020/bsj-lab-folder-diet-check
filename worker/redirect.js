// http で開かれたら https へ転送するだけ。それ以外は静的ファイルをそのまま返す（データは受け取らない・記録しない）
export default {
  fetch(request, env) {
    const url = new URL(request.url);
    if (url.protocol === 'http:') { url.protocol = 'https:'; return Response.redirect(url.href, 301); }
    return env.ASSETS.fetch(request);
  }
};

// Cloudflare Pages Function: 접속자의 공인 IP가 회사 IP일 때만 사내 주소로 보낸다.
// 사내 주소와 회사 IP는 저장소에 두지 않고 Cloudflare 환경변수(Encrypt)로 넣는다.
//   OFFICE_IPS   : 회사 공인 IP, 여러 개면 쉼표로 구분 (예: 1.2.3.4,5.6.7.8)
//   INTERNAL_URL : 이동할 사내 주소 (예: http://10.0.0.1/)
// 변수가 없거나 IP가 다르면 원래 정적 페이지(index.html)를 그대로 보여 준다.

export async function onRequest({ request, env, next }) {
  const ip = request.headers.get('CF-Connecting-IP') || '';
  const allow = (env.OFFICE_IPS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (env.INTERNAL_URL && allow.includes(ip)) {
    return new Response(null, {
      status: 302,
      headers: {
        Location: env.INTERNAL_URL,
        'Cache-Control': 'no-store, private',
      },
    });
  }

  const res = await next();
  // 같은 URL이 IP에 따라 다르게 응답하므로 캐시가 섞이지 않게 한다.
  const out = new Response(res.body, res);
  out.headers.set('Cache-Control', 'no-store, private');
  return out;
}

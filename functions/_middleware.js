// Cloudflare Pages Function: 회사 공인 IP 에서 온 접속만 사내 서버로 연결한다.
// 사내 주소와 회사 IP 는 저장소에 두지 않고 Cloudflare 환경변수(비밀)로 넣는다.
//   OFFICE_IPS   : 회사 공인 IP, 여러 개면 쉼표로 구분
//   INTERNAL_URL : 사내 서버 주소 (예: https://10.0.0.1/)
//
// 회사 IP 접속이면 판별 페이지를 응답한다. 브라우저가 사내 서버의 작은 아이콘을 https 로 읽어 보고
//   - 읽히면(=사내 루트 인증서가 설치된 PC) 사내 화면을 iframe 으로 띄워 주소창을 muggy.pages.dev 로 둔다.
//   - 안 읽히면(인증서 없음 · 서버 꺼짐 · 로컬 네트워크 접근 거부) 사내 주소로 그대로 이동한다.
// 하위 경로도 그대로 넘긴다: muggy.pages.dev/doc/a.html → 사내 서버 /doc/a.html
// 변수가 없거나 IP 가 다르면 원래 정적 페이지를 보여 준다(사외에는 사내 주소가 어디에도 나오지 않는다).

const PROBE_PATH = '/doc/doc-icon.svg'; // 사내 서버에 늘 있는 작은 그림
const PROBE_TIMEOUT_MS = 3000;

export async function onRequest({ request, env, next }) {
  const ip = request.headers.get('CF-Connecting-IP') || '';
  const allow = (env.OFFICE_IPS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (env.INTERNAL_URL && allow.includes(ip)) {
    const base = env.INTERNAL_URL.replace(/\/+$/, '');
    const url = new URL(request.url);
    const target = base + url.pathname + url.search;
    return new Response(probePage(base, target), {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store, private',
        'Referrer-Policy': 'no-referrer',
        'X-Robots-Tag': 'noindex',
      },
    });
  }

  const res = await next();
  // 같은 URL 이 IP 에 따라 다르게 응답하므로 캐시가 섞이지 않게 한다.
  const out = new Response(res.body, res);
  out.headers.set('Cache-Control', 'no-store, private');
  return out;
}

// JS 문자열 안에 넣을 값: JSON 으로 감싸고 </script> 같은 조각이 끝나지 않게 < 를 바꾼다.
function js(v) {
  return JSON.stringify(v).replace(/</g, '\\u003c');
}

function probePage(base, target) {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>muggy</title>
<style>
  html, body { height: 100%; margin: 0; background: #f6f8fa; }
  @media (prefers-color-scheme: dark) { html, body { background: #0d1117; } }
  iframe { display: block; width: 100%; height: 100%; border: 0; }
</style>
</head>
<body>
<script>
(function () {
  var base = ${js(base)}, target = ${js(target)};
  var done = false;
  function go(ok) {
    if (done) return;
    done = true;
    if (!ok) { location.replace(target); return; }
    var f = document.createElement('iframe');
    f.src = target;
    f.allow = 'clipboard-read; clipboard-write; fullscreen';
    document.body.appendChild(f);
  }
  var img = new Image();
  img.onload = function () { go(true); };
  img.onerror = function () { go(false); };
  setTimeout(function () { go(false); }, ${PROBE_TIMEOUT_MS});
  img.src = base + ${js(PROBE_PATH)} + '?probe=' + Date.now();
})();
</script>
</body>
</html>
`;
}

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
    return new Response(probePage(base, target, pageName(url.pathname)), {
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

// 처음 탭 제목: 경로의 파일 이름(확장자 뺌). 안쪽 문서가 읽히면 theme.js 가 알려 주는 문서 제목으로 바뀐다.
function pageName(pathname) {
  let last = pathname.split('/').filter(Boolean).pop() || '';
  try { last = decodeURIComponent(last); } catch (e) { /* 그대로 */ }
  last = last.replace(/\.html?$/i, '');
  return last || 'muggy';
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// 색: 아이디스 파랑(#185FA5, 다크 #4a90d9) — 사내 문서(dump_security_notice 머리글)와 같은 색
function probePage(base, target, name) {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(name)}</title>
<style>
  :root { --brand: #185FA5; --brand-d: #0C447C; --brand-l: #E6F1FB; --bg: #f6f8fa; --ink: #222; --sub: #555; --line: #cfd6de; --card: #fff; }
  @media (prefers-color-scheme: dark) {
    :root { --brand: #4a90d9; --brand-d: #79b3ec; --brand-l: #152536; --bg: #0d1117; --ink: #e6edf3; --sub: #9aa4ae; --line: #30363d; --card: #161b22; }
  }
  html, body { height: 100%; margin: 0; background: var(--bg); }
  iframe { display: block; width: 100%; height: 100%; border: 0; }
  #ask { display: none; max-width: 520px; margin: 18vh auto 0; padding: 0 0 20px; border: 1px solid var(--line); border-top: 4px solid var(--brand);
         border-radius: 8px; background: var(--card); color: var(--ink); font: 14px/1.7 "Noto Sans KR", system-ui, sans-serif; overflow: hidden; }
  #ask .logo { padding: 12px 24px; background: var(--brand-l); color: var(--brand); font-weight: 800; letter-spacing: 3px; font-size: 18px; }
  #ask .logo small { margin-left: 8px; letter-spacing: 0; font-size: 12px; font-weight: 500; color: var(--sub); }
  #ask .body { padding: 16px 24px 0; }
  #ask h1 { margin: 0 0 6px; font-size: 16px; color: var(--brand-d); }
  #ask b { color: var(--brand-d); }
  #ask button { margin-top: 14px; padding: 6px 16px; border: 1px solid var(--brand); border-radius: 6px;
                background: var(--brand); color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
  #ask button:hover { background: var(--brand-d); border-color: var(--brand-d); }
</style>
</head>
<body>
<div id="ask">
  <div class="logo">IDIS<small>사내 화면 연결</small></div>
  <div class="body">
    <h1>로컬 네트워크 접근을 허용해 주세요</h1>
    주소창 옆에 Chrome 이 묻는 「로컬 네트워크의 기기에 접근」을 <b>허용</b>하면 이 주소 그대로 사내 화면이 열립니다.<br>
    <button type="button" id="skip">허용하지 않고 바로 이동</button>
  </div>
</div>
<script>
(function () {
  var base = ${js(base)}, target = ${js(target)};
  var done = false;
  function go(ok) {
    if (done) return;
    done = true;
    if (!ok) { location.replace(target); return; }
    document.getElementById('ask').remove();
    var f = document.createElement('iframe');
    f.src = target;
    f.allow = 'clipboard-read; clipboard-write; fullscreen; local-network-access';
    document.body.appendChild(f);
    // 안쪽 문서(theme.js)가 알려 주는 제목을 탭 제목으로 쓴다.
    window.addEventListener('message', function (e) {
      var d = e.data || {};
      if (e.source === f.contentWindow && typeof d.pageTitle === 'string' && d.pageTitle) document.title = d.pageTitle;
    });
  }
  // 사내 서버의 작은 그림을 https 로 읽어 본다. 인증서가 신뢰되지 않으면 바로 실패한다.
  function probe(timeout) {
    var img = new Image();
    img.onload = function () { go(true); };
    img.onerror = function () { go(false); };
    if (timeout) setTimeout(function () { go(false); }, timeout);
    img.src = base + ${js(PROBE_PATH)} + '?probe=' + Date.now();
  }
  document.getElementById('skip').onclick = function () { go(false); };

  // Chrome 은 공개 사이트가 사설 IP 를 부르면 「로컬 네트워크 접근」 권한을 묻는다(묻는 동안 요청이 멈춘다).
  // 아직 묻지 않았으면(prompt) 시간 제한 없이 답을 기다리고, 거부(denied)면 바로 이동한다.
  function withPermission(name) {
    return navigator.permissions.query({ name: name });
  }
  if (!navigator.permissions || !navigator.permissions.query) { probe(${PROBE_TIMEOUT_MS}); return; }
  withPermission('local-network-access')
    .catch(function () { return withPermission('local-network'); })
    .then(function (st) {
      if (st.state === 'denied') { go(false); return; }
      if (st.state === 'granted') { probe(${PROBE_TIMEOUT_MS}); return; }
      document.getElementById('ask').style.display = 'block';
      st.onchange = function () { if (st.state === 'denied') go(false); };
      probe(0);
    })
    .catch(function () { probe(${PROBE_TIMEOUT_MS}); });
})();
</script>
</body>
</html>
`;
}

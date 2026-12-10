# -*- coding: utf-8 -*-
"""출근 전광판(F) 부품 한 번 뽑기 — 샘플에서 승인된 시안을 앱 부품 두 개로.
  sandbox/heroday-F/variants.html + variantF.html (12/7 전광판 시안)
  + tools/sample-multiday.py 의 OVERLAY (두 부·54·스페어 겹친 날 판, 12/10 승인)
  → public/board-f.css · public/board-f.js
처음 한 번만 쓴다. 그 뒤로는 public/board-f.* 가 원본이고, 샘플(tools/sample-multiday.py)이 그것을 읽는다.
  python tools/build-board-f.py"""
import io, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def rd(*p): return io.open(os.path.join(ROOT, *p), encoding='utf-8').read()

srcs = [rd('sandbox', 'heroday-F', 'variants.html'), rd('sandbox', 'heroday-F', 'variantF.html')]
py = rd('tools', 'sample-multiday.py')
ov = py.split('OVERLAY = r"""', 1)[1].split('"""', 1)[0]
srcs.append(ov)

css, js = [], []
for s in srcs:
    css += re.findall(r'<style>(.*?)</style>', s, re.S)
    js += re.findall(r'<script>(.*?)</script>', s, re.S)

CSS_HEAD = """/* 출근 전광판(F) — 홈 화면 '다음 행동' 자리의 전광판. 원본: 12/7 시안(variants·variantF) + 12/10 두 부·54·스페어 판.
   ★이 파일이 원본이다. 샘플(tools/sample-multiday.py)은 이 파일을 읽어 만든다. */
"""
JS_HEAD = r"""// 출근 전광판(F) — app.js 다음에 읽힌다. app.js 의 renderBoard 를 감싸 홈 화면 판을 전광판으로 그린다.
//  ★켜는 사람: 지금은 관리자만(오늘 진짜 자료로 먼저 확인). 주소에 ?vx=F 를 붙이면 그 폰에서 켜고, ?vx=0 이면 끈다.
//   꺼져 있으면 모든 감싸개가 app.js 원래 판으로 그대로 넘긴다(화면 변화 0).
//  ★이 파일이 원본이다. 샘플(tools/sample-multiday.py)은 이 파일을 읽어 만든다.
window.__VX = '0';
window.__boardFWanted = function () {
  try {
    var q = location.search || '';
    if (/[?&]vx=F\b/.test(q)) localStorage.setItem('boardF', '1');
    if (/[?&]vx=0\b/.test(q)) localStorage.setItem('boardF', '0');
    var ls = localStorage.getItem('boardF');
    if (ls === '0') return false;
    if (ls === '1') return true;
  } catch (e) { /* 저장 안 돼도 관리자면 켠다 */ }
  try { return !!(window.__SAMPLE_F || (meState && meState.user && meState.user.role === 'admin')); } catch (e) { return false; }
};
"""
JS_TAIL = r"""
// 켜기 — 로그인 정보(meState)가 들어오면 한 번 정해서 다시 그린다.
(function () {
  var tries = 0;
  function decide() {
    var on = window.__boardFWanted();
    var want = on ? 'F' : '0';
    if (window.__VX !== want) {
      window.__VX = want;
      document.body.classList.toggle('vxF', on);
      try { var sl = document.getElementById('boardSlot'); if (sl) { sl._h = ''; sl._vx = ''; } if (lastToday) renderToday(lastToday); } catch (e) {}
    }
  }
  var t = setInterval(function () {
    tries++;
    var ready = false; try { ready = !!meState; } catch (e) {}
    if (ready || tries > 60) { decide(); if (ready) clearInterval(t); }
  }, 500);
})();
"""
out_css = CSS_HEAD + '\n'.join(c.strip('\n') for c in css) + '\n'
out_js = JS_HEAD + '\n'.join(j.strip('\n') for j in js) + '\n' + JS_TAIL
for name, body in (('board-f.css', out_css), ('board-f.js', out_js)):
    p = os.path.join(ROOT, 'public', name)
    tmp = p + '.tmp'
    io.open(tmp, 'w', encoding='utf-8', newline='\n').write(body)
    os.replace(tmp, p)
    sys.stdout.write('%s %d bytes\n' % (p, os.path.getsize(p)))

"""Build the numerical methods decks from the corresponding lecture articles."""
from pathlib import Path
import re
from html import escape, unescape

ROOT = Path(__file__).resolve().parents[1] / 'nm'
# A topic may cover several consecutive headings. Its pages are fitted at runtime.
TOPICS = {
 '01':'overview problem model task grid time-step substitution boundary heat-error conclusion',
 '01b':'overview problem sources float round eps cancel sum cond summary',
 '02':'overview problem intro taylor landau practice horner expneg approx test-case',
 '03':'overview problem intro linear lagrange divdiff error pwl runge test-case',
 '04':'overview problem runge cheb nodes linear spline tridiag summary test-case',
 '05':'overview problem noise task normal degree residual solve legendre test-case',
 '06':'overview problem task fd order coef round noise transport test-case',
 '07':'overview problem task simple comp runge gauss adapt ode test-case',
 '08':'overview problem task mean error rng variance transport test-case',
 '09':'overview problem task gauss pivot lu chol sparse check test-case',
 '10':'overview problem task norms thomas iter jacobi sor cg test-case',
 '11':'overview problem task bisect simple newton secant system bratu test-case',
 '12':'overview problem task explicit stiff implicit gear rosenbrock summary test-case',
 '13':'overview problem task heat interpolation quadrature check refine summary test-case',
}

def build(slug,starts):
    src=(ROOT/f'w{slug}.html').read_text('utf8')
    topic=starts.split()
    head=src.split('</head>')[0]
    head=re.sub(r'<script>if \(\[.*?</script>', '', head, flags=re.S)
    title=re.search('<h1[^>]*>(.*?)</h1>',src,re.S)[1]
    title=escape(unescape(re.sub('<[^>]*>','',title)))
    section=1 if slug=='01' else 2 if slug=='01b' else int(slug)+1
    article=src.split('<article>')[1].split('</article>')[0]
    if slug in ['01','01b']:
        article=re.sub(r'<section aria-labelledby="(?:subject|errors)">','',article)
        article=article.rsplit('</section>',1)[0]
    positions=[0]+[article.index('<h2 id="'+i+'">') for i in topic[1:]]+[len(article)]
    assert positions==sorted(positions) and len(topic)<=10
    slides='\n'.join('<section class="panel" data-topic="'+t+'">'+article[a:b]+'</section>' for a,b,t in zip(positions,positions[1:],topic))
    text=head+f"""<link rel="stylesheet" href="presentation.css">
<script defer src="../js/slide-tools.js"></script>
<script defer src="slides.js"></script>
</head>
<body class="presentation" data-lecture="w{slug}">
<main class="reader">
<nav class="present-top"><a href="w{slug}.html">§ {section} · {title}</a><a href="index.html">Курс</a><button type="button" id="screen">На весь экран</button></nav>
<article>{slides}</article>
<div class="controls">
<button type="button" id="prev">Назад</button>
<select id="topics" aria-label="Тема слайда"></select>
<select id="demos" aria-label="Перейти к разбору"><option value="">Опыты и схемы</option></select>
<span aria-live="polite" id="position"></span>
<button type="button" id="next">Далее</button>
</div></main></body></html>
"""
    (ROOT/f'w{slug}-slides.html').write_text(text,'utf8')

if __name__=='__main__':
    for key,value in TOPICS.items():build(key,value)

import sys, os
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'wordpress-plugin', 'trainer-hub', 'assets', 'app')
css=open(os.path.join(A, 'app.css')).read(); core=open(os.path.join(A, 'core.js')).read(); ui=open(os.path.join(A, 'ui.js')).read(); feats=''.join('<script>'+open(os.path.join(A, f)).read()+'</script>\n' for f in ['features1.js','features2.js','features3.js','features4.js','features5.js','features6.js','features7.js','features8.js'] if __import__('os').path.exists(os.path.join(A, f)))
html=f'''<!DOCTYPE html>
<html lang="en-AU"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Trainer Hub MVP</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>{css}</style>
<script>new MutationObserver(()=>{{for(const c of document.querySelectorAll('.stack td:not([data-l])')){{let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}}}}).observe(document,{{childList:true,subtree:true}})</script>
</head><body><div id="app"><div class="content"><p>Loading Trainer Hub…</p></div></div>
<script>{core}</script>
<script>{ui}</script>
{feats}<script>TH.boot()</script>
</body></html>'''
open(sys.argv[1],'w').write(html)

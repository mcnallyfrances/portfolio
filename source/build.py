"""Build a single-file preview of Mac's Apps Script portfolio site.

Usage: python build_preview.py <site_dir> <out.html>
<site_dir> holds Index.html, Code.gs, and an img/ folder with the files from
the Drive folder "Portfolio site images". Tokens are filled the way Code.gs
fills them on the live site:
  {{IMG:name|alt}} -> <img> (or nothing if the file is missing; empty .photo hides itself)
  {{SRC:name}}     -> data URI (or data:,)
  {{LINK:key}}     -> CONFIG.LINKS[key] read from Code.gs (blank hides the button)
"""
import base64, re, sys, os, html

site, out = sys.argv[1], sys.argv[2]
FILES = '--files' in sys.argv  # write images as separate files next to the page (faster on phones)
import shutil
used = set()
src = open(os.path.join(site, 'Index.html'), encoding='utf-8').read()
code = open(os.path.join(site, 'Code.gs'), encoding='utf-8').read()
block = code.split('LINKS: {', 1)[1].split('}', 1)[0]
links = dict(re.findall(r"^\s*(\w+):\s*'([^']*)'", block, re.M))

MIME = {'png': 'image/png', 'jpg': 'image/jpeg', 'jpeg': 'image/jpeg',
        'mp3': 'audio/mpeg', 'svg': 'image/svg+xml', 'gif': 'image/gif'}

def data_uri(name):
    p = os.path.join(site, 'img', name)
    if not os.path.exists(p):
        return None
    if FILES:
        used.add(name)
        return 'img/' + name
    mime = MIME.get(name.rsplit('.', 1)[-1].lower(), 'application/octet-stream')
    return 'data:%s;base64,%s' % (mime, base64.b64encode(open(p, 'rb').read()).decode())

def rimg(m):
    s, alt = data_uri(m.group(1)), m.group(2)
    if s:
        return '<img src="%s" alt="%s"%s>' % (s, html.escape(alt), ' loading="lazy"' if FILES else '')
    missing.append(m.group(1))
    return ''

missing = []
src = re.sub(r'\{\{IMG:([^|}]+)\|([^}]*)\}\}', rimg, src)
src = re.sub(r'\{\{SRC:([^}]+)\}\}', lambda m: data_uri(m.group(1)) or 'data:,', src)
src = re.sub(r'\{\{LINK:([^}]+)\}\}', lambda m: links.get(m.group(1), ''), src)
open(out, 'w', encoding='utf-8').write(src)
if FILES:
    dest = os.path.join(os.path.dirname(os.path.abspath(out)), 'img')
    os.makedirs(dest, exist_ok=True)
    for n in used:
        shutil.copy2(os.path.join(site, 'img', n), os.path.join(dest, n))
print('ok', len(src), 'bytes | links set:', ', '.join(k for k, v in links.items() if v) or 'none',
      '| missing images:', ', '.join(sorted(set(missing))) or 'none')

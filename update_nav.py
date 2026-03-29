import glob
import os

html_files = glob.glob('public/*.html')
for file in html_files:
    if 'admin.html' in file or 'login.html' in file:
        continue
    with open(file, 'r', encoding='utf-8') as f:
        content = f.read()
    
    # Task 2
    content = content.replace('>From Principal</a>', '>Correspondent&amp;Principal</a>')
    
    # Task 3
    gallery_active = '<li><a href="gallery.html" class="active">Gallery</a></li>'
    gallery_inactive = '<li><a href="gallery.html">Gallery</a></li>'
    alumni_link = '\n                <li><a href="alumni.html">Our Proud Alumni</a></li>'
    
    if gallery_active in content and alumni_link not in content:
        content = content.replace(gallery_active, gallery_active + alumni_link)
    elif gallery_inactive in content and alumni_link not in content:
        content = content.replace(gallery_inactive, gallery_inactive + alumni_link)

    # Task 4
    if 'principal.html' in file:
        content = content.replace('<title>From Principal - Edutopia</title>', '<title>Correspondent & Principal - Edutopia</title>')
        content = content.replace('<h2>Message From the Principal</h2>', '<h2>Message From the Correspondent & Principal</h2>')

    with open(file, 'w', encoding='utf-8') as f:
        f.write(content)

print(f'Processed {len(html_files)} files.')

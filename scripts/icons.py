from PIL import Image,ImageDraw
from pathlib import Path
for size,name in [(180,'apple'),(192,'icon-192'),(512,'icon-512')]:
    i=Image.new('RGB',(1024,1024),'#13232e')
    d=ImageDraw.Draw(i)
    for box in [(96,336,928,688),(224,224,800,800)]:d.ellipse(box,outline='#59e0c2',width=46)
    i=i.rotate(35,fillcolor='#13232e',resample=Image.Resampling.BICUBIC)
    d=ImageDraw.Draw(i)
    d.ellipse((432,432,592,592),fill='#74f6d2')
    d.ellipse((720,208,848,336),fill='white')
    i.resize((size,size),Image.Resampling.LANCZOS).save(Path('apps/mobile/public')/(name+'.png'))

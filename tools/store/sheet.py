from PIL import Image
a=[Image.open(f'v2/out/{n}.png').convert('RGB') for n in range(1,9)]; h=1060; a=[i.resize((int(1320*h/2868),h),Image.LANCZOS) for i in a]; w=a[0].width
m=Image.new('L',(w,h),0)
from PIL import ImageDraw
ImageDraw.Draw(m).rounded_rectangle((0,0,w-1,h-1),44,fill=255)
s=Image.new('RGB',(w*4+24*5,h*2+24*3),'#000')
for n,i in enumerate(a): s.paste(i,(24+(n%4)*(w+24),24+(n//4)*(h+24)),m)
s.save('ZONE_앱스토어_시안2.png')

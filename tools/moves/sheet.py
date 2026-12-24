import sys
from PIL import Image
out,cols,bg=sys.argv[1],int(sys.argv[2]),(31,35,44)
ims=[Image.open(p).convert('RGBA') for p in sys.argv[3:]]; w,h=ims[0].size; r=(len(ims)+cols-1)//cols
S=Image.new('RGB',(w*cols,h*r),bg)
for i,im in enumerate(ims): S.paste(im,(i%cols*w,i//cols*h),im)
S.save(out)

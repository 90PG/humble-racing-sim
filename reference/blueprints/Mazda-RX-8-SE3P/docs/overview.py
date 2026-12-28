"""Compare the four SE3P bodies under the same two assembly-check cameras."""
from PIL import Image, ImageDraw, ImageFont
from versions import root, version

def font(size, bold=False):
    file = 'Arial Bold.ttf' if bold else 'Arial.ttf'
    try:
        return ImageFont.truetype('/System/Library/Fonts/Supplemental/'+file,size)
    except OSError:
        return ImageFont.load_default(size=size)


def draw_overview():
    # The angle sheets have two columns. Their first row is always the
    # front and rear quarter pair. Preserve pixel scale across all cars.
    rows = ['rx8','rx8ms','rx8s08','rx8spirit']
    width,header,line = 1620,98,498
    result = Image.new('RGB',(width,header+line*len(rows)),'#ffffff')
    draw = ImageDraw.Draw(result)
    draw.rectangle((0,0,width,header),'#132432')
    draw.text((36,48),'MAZDA   RX-8',font=font(46,True),fill='white',anchor='lm')
    draw.text((width-36,48),'SE3P    /    JAPAN      2003 – 2011',font=font(28,True),fill='#d6e3ec',anchor='rm')
    for i,car in enumerate(rows):
        folder,record,_,_,color = version(car)
        top = header+i*line
        family = record['family']
        badge = family['badge']
        if car=='rx8spirit':
            badge += '   /   Type RS body'
        y = top+35
        draw.rectangle((24,top+14,34,top+56),'#'+color)
        draw.text((54,y),str(family['year'])+'    '+badge,font=font(33,True),fill='#162838',anchor='lm')
        draw.text((width-34,y),family['gearbox']+'     /     '+str(record['spec']['mass'])+' kg',
                  font=font(28),fill='#39505f',anchor='rm')
        with Image.open(folder/'checks/model-quarters.png') as sheet:
            assert sheet.size==(1620,860)
            result.paste(sheet.crop((0,0,1620,430)),(0,top+68))
    result.save(root/'checks/model-series.png')


if __name__=='__main__':
    draw_overview()

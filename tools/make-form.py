"""Regenerate the shipped PDF after changing form-layout.mjs. Run from the project root."""
import subprocess
from xml.etree import ElementTree as ET
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase import pdfmetrics
from reportlab.lib.units import mm

source = subprocess.check_output(["node", "--input-type=module", "-e",
    "import {formSVG} from './js/form-layout.mjs';process.stdout.write(formSVG())"])
for name, filename in [('normal','malgun.ttf'), ('bold','malgunbd.ttf')]:
    pdfmetrics.registerFont(TTFont(name, 'C:/Windows/Fonts/' + filename))
root = ET.fromstring(source)
width, height_mm = map(float, root.attrib['viewBox'].split()[2:])
c = Canvas('omr-a4-card.pdf', pagesize=(width*mm,height_mm*mm))
c.setTitle('OMR A4')
for element in root:
    attrs = element.attrib
    def size(key):
        return float(attrs[key])*mm
    def height(key):
        return height_mm*mm-size(key)
    if element.tag.endswith('rect') and 'x' in attrs:
        c.rect(size('x'),height('y')-size('height'),size('width'),size('height'),fill=1,stroke=0)
    elif element.tag.endswith('line'):
        c.saveState()
        c.setStrokeColor(attrs['stroke'])
        c.setLineWidth(size('stroke-width'))
        c.line(size('x1'),height('y1'),size('x2'),height('y2'))
        c.restoreState()
    elif element.tag.endswith('ellipse'):
        x,y,rx,ry=size('cx'),height('cy'),size('rx'),size('ry')
        c.setLineWidth(size('stroke-width'))
        c.ellipse(x-rx,y-ry,x+rx,y+ry)
    elif element.tag.endswith('text'):
        c.setFont('bold' if attrs['font-weight']=='700' else 'normal',size('font-size'))
        draw={'middle':c.drawCentredString,'end':c.drawRightString,'start':c.drawString}[attrs['text-anchor']]
        draw(size('x'),height('y'),element.text)
c.save()

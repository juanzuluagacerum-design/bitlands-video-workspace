from PIL import Image, ImageDraw
from io import BytesIO
from pathlib import Path
import struct

root = Path(__file__).resolve().parent.parent / 'public' / 'demo'
root.mkdir(parents=True, exist_ok=True)

def size(value):
    for width in range(1, 9):
        if value < (1 << (7 * width)) - 1:
            return ((1 << (7 * width)) | value).to_bytes(width, 'big')
    raise ValueError('EBML size')

def element(tag, data):
    tag_bytes = bytes.fromhex(tag)
    return tag_bytes + size(len(data)) + data

def uint(tag, value):
    return element(tag, value.to_bytes(max(1, (value.bit_length() + 7) // 8), 'big'))

header = element('1A45DFA3', uint('4286', 1) + uint('42F7', 1) + uint('42F2', 4) + uint('42F3', 8) + element('4282', b'webm') + uint('4287', 2) + uint('4285', 2))
info = element('1549A966', uint('2AD7B1', 1000000) + element('4D80', b'Local test fixture') + element('5741', b'Local test fixture') + element('4489', struct.pack('>d', 2000)))
track = element('1654AE6B', element('AE', uint('D7', 1) + uint('73C5', 1) + uint('83', 1) + element('86', b'V_VP8') + uint('23E383', 83333333) + element('E0', uint('B0', 320) + uint('BA', 180))))

def create(name, color, label):
    blocks = uint('E7', 0)
    for frame in range(24):
        image = Image.new('RGB', (320, 180), '#26344f')
        draw = ImageDraw.Draw(image)
        draw.rounded_rectangle((20, 20, 300, 160), radius=12, outline=color, width=2)
        draw.text((38, 43), 'VIDLANZE', fill='white')
        draw.text((38, 78), 'VIDEO SINTETICO DE PRUEBA', fill='#b4c0d7')
        draw.text((38, 98), label, fill=color)
        draw.rounded_rectangle((38, 130, 42 + int(frame / 23 * 238), 140), radius=3, fill=color)
        encoded = BytesIO()
        image.save(encoded, format='WEBP', quality=65, lossless=False)
        data = encoded.getvalue()
        offset = 12
        vp8 = None
        while offset + 8 <= len(data):
            kind = data[offset:offset + 4]
            length = int.from_bytes(data[offset + 4:offset + 8], 'little')
            if kind == b'VP8 ': vp8 = data[offset + 8:offset + 8 + length]; break
            offset += 8 + length + (length % 2)
        assert vp8 is not None, 'Pillow did not encode VP8'
        block = b'\x81' + struct.pack('>h', round(frame * 1000 / 12)) + b'\x80' + vp8
        blocks += element('A3', block)
    segment = element('18538067', info + track + element('1F43B675', blocks))
    path = root / name
    path.write_bytes(header + segment)
    print(name, path.stat().st_size)


# Optional regeneration tool: Python + Pillow. The app ships the resulting files.
colors = ['#cf8c50', '#9c8bd6', '#74b4c7', '#8fac80', '#db9ca9', '#dcc17d']
for kind, label in [('raw', 'MATERIAL CRUDO'), ('edited', 'ENTREGA EDITADA')]:
    for index, color in enumerate(colors, 1):
        create(f'demo-{kind}-{index:02d}.webm', color, f'{label} {index:02d}')

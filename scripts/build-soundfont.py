"""
Builds public/soundfont/riff-guitars.sf3 for the alphaTab player from GeneralUser GS.

alphaTab's bundled sonivox is a ~1 MB General MIDI bank and its guitars sound like a
synth. This keeps the guitar, bass and drum presets of GeneralUser GS 2.0
(S. Christian Collins, free to use and redistribute, see public/soundfont/LICENSE.md) and
recompresses them as SF3 (Ogg Vorbis samples), which alphaTab 1.8 decodes.

Two details of alphaTab's loader (Hydra / TinySoundFont) shape the output:
  * it only plays samples flagged mono: left/right halves of stereo pairs are skipped, so
    every kept sample is written as mono (the instrument zones still pan them L/R);
  * for Vorbis samples it ignores shdr start/end and takes the loop points relative to the
    start of the decoded sample.

Usage (needs `pip install soundfile numpy`):
    python scripts/build-soundfont.py GeneralUser-GS.sf2 public/soundfont/riff-guitars.sf3
"""

import io
import struct
import sys

import numpy as np
import soundfile as sf

# GM programs kept from bank 0 (alphaTab plays Guitar Pro tracks from it): guitars and basses,
# and the standard drum kit (bank 128). The GS variation banks are left out. The player loads
# this on top of sonivox, which still covers every other instrument of a score.
KEEP_PROGRAMS = set(range(24, 40))
KEEP_DRUM_PRESETS = {0}
VORBIS_COMPRESSION = 0.35  # libsndfile 0 (best) .. 1 (smallest)


def read_chunks(data, offset, end):
    """Yields (id, start, size) of the RIFF sub-chunks in data[offset:end]."""
    while offset + 8 <= end:
        cid = data[offset:offset + 4].decode('latin-1')
        size = struct.unpack_from('<I', data, offset + 4)[0]
        yield cid, offset + 8, size
        offset += 8 + size + (size & 1)


def parse(path):
    data = open(path, 'rb').read()
    assert data[:4] == b'RIFF' and data[8:12] == b'sfbk', 'not a SoundFont 2 file'
    out = {}
    for cid, start, size in read_chunks(data, 12, len(data)):
        if cid != 'LIST':
            continue
        kind = data[start:start + 4].decode('latin-1')
        for sub, s, n in read_chunks(data, start + 4, start + size):
            out[(kind, sub)] = data[s:s + n]
    return out


def records(raw, fmt):
    size = struct.calcsize(fmt)
    return [struct.unpack_from(fmt, raw, i) for i in range(0, len(raw) - size + 1, size)]


PHDR = '<20sHHHIII'
BAG = '<HH'
MOD = '<HHhHH'
GEN = '<HH'
INST = '<20sH'
SHDR = '<20sIIIIIBbHH'

GEN_INSTRUMENT = 41
GEN_SAMPLE_ID = 53


def main(src, dst):
    c = parse(src)
    phdr = records(c[('pdta', 'phdr')], PHDR)
    pbag = records(c[('pdta', 'pbag')], BAG)
    pmod = records(c[('pdta', 'pmod')], MOD)
    pgen = records(c[('pdta', 'pgen')], GEN)
    inst = records(c[('pdta', 'inst')], INST)
    ibag = records(c[('pdta', 'ibag')], BAG)
    imod = records(c[('pdta', 'imod')], MOD)
    igen = records(c[('pdta', 'igen')], GEN)
    shdr = records(c[('pdta', 'shdr')], SHDR)
    smpl = np.frombuffer(c[('sdta', 'smpl')], dtype='<i2')

    def keep_preset(p):
        bank, prog = p[2], p[1]
        if bank == 128:
            return prog in KEEP_DRUM_PRESETS
        return bank == 0 and prog in KEEP_PROGRAMS

    presets = [i for i in range(len(phdr) - 1) if keep_preset(phdr[i])]

    # ── Presets → instruments ──
    out_phdr, out_pbag, out_pmod, out_pgen = [], [], [], []
    inst_map = {}
    for i in presets:
        name, prog, bank, bag0, lib, genre, morph = phdr[i]
        out_phdr.append((name, prog, bank, len(out_pbag), lib, genre, morph))
        for b in range(bag0, phdr[i + 1][3]):
            out_pbag.append((len(out_pgen), len(out_pmod)))
            out_pmod.extend(pmod[pbag[b][1]:pbag[b + 1][1]])
            for oper, amount in pgen[pbag[b][0]:pbag[b + 1][0]]:
                if oper == GEN_INSTRUMENT:
                    amount = inst_map.setdefault(amount, len(inst_map))
                out_pgen.append((oper, amount))

    # ── Instruments → samples ──
    out_inst, out_ibag, out_imod, out_igen = [], [], [], []
    sample_map = {}
    for old in sorted(inst_map, key=inst_map.get):
        name, bag0 = inst[old]
        out_inst.append((name, len(out_ibag)))
        for b in range(bag0, inst[old + 1][1]):
            out_ibag.append((len(out_igen), len(out_imod)))
            out_imod.extend(imod[ibag[b][1]:ibag[b + 1][1]])
            for oper, amount in igen[ibag[b][0]:ibag[b + 1][0]]:
                if oper == GEN_SAMPLE_ID:
                    amount = sample_map.setdefault(amount, len(sample_map))
                out_igen.append((oper, amount))

    # ── Samples → Ogg Vorbis ──
    blobs, out_shdr, offset = [], [], 0
    for old in sorted(sample_map, key=sample_map.get):
        name, start, end, loop_s, loop_e, rate, pitch, corr, _link, stype = shdr[old]
        assert not stype & 0x8000, f'ROM sample {name!r}'
        pcm = smpl[start:end].astype(np.float32) / 32768.0
        buf = io.BytesIO()
        sf.write(buf, pcm, rate, format='OGG', subtype='VORBIS',
                 compression_level=VORBIS_COMPRESSION)
        blob = buf.getvalue()
        blob += b'\0' * (len(blob) & 1)
        out_shdr.append((name, offset, offset + len(blob),
                         max(0, loop_s - start), max(0, loop_e - start),
                         rate, pitch, corr, 0, 0x01 | 0x10))  # mono, Vorbis
        blobs.append(blob)
        offset += len(blob)

    # ── Terminal records ──
    out_phdr.append((b'EOP', 0, 0, len(out_pbag), 0, 0, 0))
    out_pbag.append((len(out_pgen), len(out_pmod)))
    out_pmod.append((0, 0, 0, 0, 0))
    out_pgen.append((0, 0))
    out_inst.append((b'EOI', len(out_ibag)))
    out_ibag.append((len(out_igen), len(out_imod)))
    out_imod.append((0, 0, 0, 0, 0))
    out_igen.append((0, 0))
    out_shdr.append((b'EOS', 0, 0, 0, 0, 0, 0, 0, 0, 0))

    def pack(fmt, rows):
        return b''.join(struct.pack(fmt, *r) for r in rows)

    def chunk(cid, payload):
        return cid.encode() + struct.pack('<I', len(payload)) + payload + b'\0' * (len(payload) & 1)

    def zstr(s):
        b = s.encode('latin-1') + b'\0'
        return b + b'\0' * (len(b) & 1)

    info = b'INFO' + b''.join([
        chunk('ifil', struct.pack('<HH', 3, 1)),
        chunk('isng', zstr('EMU8000')),
        chunk('INAM', zstr('Riff Routine Guitars')),
        chunk('ICOP', zstr('GeneralUser GS v2.0.3 by S. Christian Collins')),
        chunk('ICMT', zstr('Guitar, bass and drum presets of GeneralUser GS '
                           '(https://www.schristiancollins.com), recompressed as SF3.')),
        chunk('ISFT', zstr('riff-routine build-soundfont.py')),
    ])
    sdta = b'sdta' + chunk('smpl', b''.join(blobs))
    pdta = b'pdta' + b''.join([
        chunk('phdr', pack(PHDR, out_phdr)), chunk('pbag', pack(BAG, out_pbag)),
        chunk('pmod', pack(MOD, out_pmod)), chunk('pgen', pack(GEN, out_pgen)),
        chunk('inst', pack(INST, out_inst)), chunk('ibag', pack(BAG, out_ibag)),
        chunk('imod', pack(MOD, out_imod)), chunk('igen', pack(GEN, out_igen)),
        chunk('shdr', pack(SHDR, out_shdr)),
    ])
    body = b'sfbk' + chunk('LIST', info) + chunk('LIST', sdta) + chunk('LIST', pdta)
    with open(dst, 'wb') as f:
        f.write(b'RIFF' + struct.pack('<I', len(body)) + body)

    names = sorted({(p[2], p[1], p[0].split(b'\0')[0].decode('latin-1')) for p in out_phdr[:-1]})
    print(f'{len(out_phdr) - 1} presets, {len(out_inst) - 1} instruments, '
          f'{len(out_shdr) - 1} samples -> {dst} ({(8 + len(body)) / 1e6:.1f} MB)')
    for bank, prog, name in names:
        print(f'  bank {bank:3} program {prog:3}  {name}')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])

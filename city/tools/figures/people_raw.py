"""Hands meshes and bones from Python to tools/figures/people.mjs: 4-byte length, JSON { name: [type, count, byte offset] | value }, then the arrays."""
import json, struct
import numpy as np

def write(path, **items):
    head, blobs, at = {}, [], 0
    for k, v in items.items():
        if isinstance(v, np.ndarray):
            v = np.ascontiguousarray(v)
            t = {'f': 'f4', 'i': 'i4', 'u': 'u1' if v.dtype == np.uint8 else 'i4', 'b': 'u1'}[v.dtype.kind]
            a = v.astype({'f4': '<f4', 'i4': '<i4', 'u1': np.uint8}[t]).tobytes()
            head[k] = [t, v.size, at]
            a += b'\0' * (-len(a) % 4)
            blobs.append(a)
            at += len(a)
        else:
            head[k] = v
    j = json.dumps(head).encode()
    j += b' ' * (-(4 + len(j)) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<I', len(j)) + j + b''.join(blobs))

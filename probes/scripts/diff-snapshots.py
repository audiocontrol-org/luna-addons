import json, sys
a = json.load(open(sys.argv[1]))
b = json.load(open(sys.argv[2]))
def key(i): return (i['track'], i['slot'])
old = {key(i): i['values'] for i in a.get('inserts', a.get('data', {}).get('inserts', []))}
for i in b.get('inserts', b.get('data', {}).get('inserts', [])):
    before = old.get(key(i), {})
    for pid, v in i['values'].items():
        if before.get(pid) != v:
            print(f"{i['track']} {i['slot']} {pid}: {before.get(pid)!r} -> {v!r}")

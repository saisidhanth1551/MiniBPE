import re
def merge_pair(l,pair):
    res=[]
    for word in l:
        x=[]
        i=0
        while i<len(word):
            if i<len(word)-1 and (word[i],word[i+1]) == pair:
                x.append(word[i]+word[i+1])
                i+=2
            else:
                x.append(word[i])
                i+=1
        res.append(x)
    return res

with open("data/input.txt","r") as f:
    text = f.read()

chunks=re.findall(r"\S+|\s+",text)
l=[]
for word in chunks:
    l.append([bytes([i]) for i in word.encode("utf-8")])

merges=[]
for _ in range(10):
    d={}
    for word in l:
        for i in range(len(word)-1):
            if (word[i],word[i+1]) not in d:
                d[(word[i],word[i+1])]=1
            else:
                d[(word[i],word[i+1])]+=1
    if not d:
        break

    max_feq=max(d.items(),key=lambda x:x[1])
    pair=max_feq[0]
    merges.append(pair)
    l=merge_pair(l,pair)

x=[list(text.encode("utf-8"))]
seen=set()
tokens=[]
for word in x:
    for step in word:
        if step not in seen:
            seen.add(step)
            tokens.append(step)
for pair in merges:
    p=pair[0]+pair[1]
    if p not in seen:
        seen.add(p)
        tokens.append(p)

vocab={}
for i in range(256):
    vocab[bytes([i])]=i

for pair in merges:
    p=pair[0]+pair[1]
    if p not in vocab:
        vocab[p]=len(vocab)

def encode(a,merges,vocab):
    for i in merges:
        a=merge_pair(a,i)
    ids=[]
    for word in a:
        for token in word:
            if token in vocab:
                ids.append(vocab[token])
    return a,ids


reverse_vocab={}
for token,id in vocab.items():
    reverse_vocab[id]=token

def decode(ids,reverse_vocab):
    res=[]
    for i in ids:
        res.append(reverse_vocab[i])
    ans=b"".join(res)
    return ans.decode("utf-8")


original = input()
chunks = re.findall(r"\S+|\s+",original)
a=[]

for word in chunks:
    a.append([bytes([i]) for i in word.encode("utf-8")])

res,ids = encode(a,merges,vocab)


d_code = decode(ids,reverse_vocab)

print("Original:",original)
print("Tokens:",res)
print("IDs:",ids)
print("Decoded:",d_code)
print("Match:",original == d_code)
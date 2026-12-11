import re
import json

class MiniBPE:
    def __init__(self,num_merges=100):
        self.num_merges=num_merges
        self.merges=[]
        self.vocab={}
        self.reverse_vocab={}

    def merge_pair(self,l,pair):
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

    def train(self,text):
        chunks=re.findall(r"\S+|\s+",text)
        l=[]
        for word in chunks:
            l.append([bytes([i]) for i in word.encode("utf-8")])

        self.merges=[]
        for _ in range(self.num_merges):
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
            self.merges.append(pair)
            l=self.merge_pair(l,pair)

        self.vocab={}
        for i in range(256):
            self.vocab[bytes([i])]=i

        for pair in self.merges:
            p=pair[0]+pair[1]
            if p not in self.vocab:
                self.vocab[p]=len(self.vocab)

        self.reverse_vocab={}
        for token,token_id in self.vocab.items():
            self.reverse_vocab[token_id]=token

        return self

    def encode(self,text):
        chunks=re.findall(r"\S+|\s+",text)
        a=[]

        for word in chunks:
            a.append([bytes([i]) for i in word.encode("utf-8")])

        for pair in self.merges:
            a=self.merge_pair(a,pair)

        ids=[]
        for word in a:
            for token in word:
                ids.append(self.vocab[token])

        return a,ids

    def decode(self,ids):
        res=[]

        for i in ids:
            res.append(self.reverse_vocab[i])

        ans=b"".join(res)
        return ans.decode("utf-8")

    def save(self,path):
        data={
            "num_merges" : self.num_merges,
            "merges": [
                [pair[0].hex(),pair[1].hex()]
                for pair in self.merges
            ]
        }

        with open(path,"w",encoding="utf-8") as f:
            json.dump(data,f,indent=4)

    def load(self,path):
        with open(path,"r",encoding="utf-8") as f:
            data=json.load(f)
        self.num_merges=data["num_merges"]
        self.merges=[]
        for pair in data["merges"]:
            pair[0]=bytes.fromhex(pair[0])
            pair[1]=bytes.fromhex(pair[1])
            self.merges.append((pair[0],pair[1]))

        self.vocab={}
        for i in range(256):
            self.vocab[bytes([i])]=i

        for pair in self.merges:
            p=pair[0]+pair[1]
            if p not in self.vocab:
                self.vocab[p]=len(self.vocab)

        self.reverse_vocab={}
        for token,token_id in self.vocab.items():
            self.reverse_vocab[token_id]=token
        return self
    
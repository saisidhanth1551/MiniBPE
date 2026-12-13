
import re
import json

class MiniBPE:
    def __init__(self,num_merges=100):
        self.num_merges=num_merges
        self.merges=[]
        self.vocab={}
        self.reverse_vocab={}
        self.special_tokens={}
        self.reverse_special_tokens={}

    def merge_pair(self,l,pair):
        res=[]

        for word in l:
            x=[]
            i=0

            while i<len(word):
                if i<len(word)-1 and (word[i],word[i+1])==pair:
                    x.append(word[i]+word[i+1])
                    i+=2
                else:
                    x.append(word[i])
                    i+=1

            res.append(x)

        return res

    def build_vocab(self):
        self.vocab={}

        for i in range(256):
            self.vocab[bytes([i])]=i

        for pair in self.merges:
            p=pair[0]+pair[1]

            if p not in self.vocab:
                self.vocab[p]=len(self.vocab)

        self.reverse_vocab={
            token_id:token
            for token,token_id in self.vocab.items()
        }

        self.special_tokens={
            "<PAD>":len(self.vocab),
            "<BOS>":len(self.vocab)+1,
            "<EOS>":len(self.vocab)+2
        }

        self.reverse_special_tokens={
            v:k for k,v in self.special_tokens.items()
        }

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
                    pair=(word[i],word[i+1])
                    d[pair]=d.get(pair,0)+1

            if not d:
                break

            pair=max(d.items(),key=lambda x:x[1])[0]

            self.merges.append(pair)
            l=self.merge_pair(l,pair)

        self.build_vocab()

        return self

    def encode(self,text,add_bos=False,add_eos=False):
        chunks=re.findall(r"\S+|\s+",text)
        a=[]

        for word in chunks:
            a.append([bytes([i]) for i in word.encode("utf-8")])

        for pair in self.merges:
            a=self.merge_pair(a,pair)

        tokens=[]
        ids=[]

        if add_bos:
            tokens.append("<BOS>")
            ids.append(self.special_tokens["<BOS>"])

        for word in a:
            for token in word:
                tokens.append(token)
                ids.append(self.vocab[token])

        if add_eos:
            tokens.append("<EOS>")
            ids.append(self.special_tokens["<EOS>"])

        return tokens,ids

    def decode(self,ids,skip_special_tokens=False):
        res=[]

        for i in ids:
            if i in self.reverse_special_tokens:
                if not skip_special_tokens:
                    res.append(self.reverse_special_tokens[i].encode("utf-8"))
            elif i in self.reverse_vocab:
                res.append(self.reverse_vocab[i])
            else:
                raise ValueError(f"Unknown token ID: {i}")

        ans=b"".join(res)

        return ans.decode("utf-8")

    def pad(self,ids,max_length):
        if len(ids)>max_length:
            raise ValueError("Sequence exceeds maximum length")

        return ids+[self.special_tokens["<PAD>"]] * (max_length-len(ids))

    def save(self,path):
        data={
            "num_merges":self.num_merges,
            "merges":[
                [pair[0].hex(),pair[1].hex()]
                for pair in self.merges
            ],
            "special_tokens":list(self.special_tokens.keys())
        }

        with open(path,"w",encoding="utf-8") as f:
            json.dump(data,f,indent=4)

    def load(self,path):
        with open(path,"r",encoding="utf-8") as f:
            data=json.load(f)

        self.num_merges=data["num_merges"]

        self.merges=[]

        for pair in data["merges"]:
            self.merges.append((
                bytes.fromhex(pair[0]),
                bytes.fromhex(pair[1])
            ))

        self.build_vocab()

        return self

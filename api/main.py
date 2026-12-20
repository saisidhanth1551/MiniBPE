from fastapi import FastAPI,HTTPException
from pydantic import BaseModel
from tokenizer.core import MiniBPE
from fastapi.middleware.cors import CORSMiddleware

app=FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

tokenizer = MiniBPE(num_merges=10)
is_trained=False

@app.get("/")
def home():
    return {
        "message" : "MiniBPE API is running",
        "status" : "success"
    }

class EncodeRequest(BaseModel):
    text : str

class TrainRequest(BaseModel):
    text : str

class DecodeRequest(BaseModel):
    ids: list[int]

@app.post("/encode")
def encode_text(request: EncodeRequest):
    if is_trained:
        tokens,ids = tokenizer.encode(request.text,add_bos=True,add_eos=True)
        token_values=[]
        for i in tokens:
            if isinstance(i,bytes):
                token_values.append(i.hex())
            else:
                token_values.append(i)

        return {
            "text" : request.text,
            "tokens" : token_values,
            "ids" : ids
        }
    else:
        raise HTTPException(
            status_code=400,
            detail="Tokenizer has not been trained."
        )

@app.post("/train")
def train_text(request: TrainRequest):
    tokenizer.train(request.text)
    tokenizer.save("tokenizer.json")
    global is_trained
    is_trained=True
    return {
        "message" : "Tokenizer trained successfully",
        "num_merges" : len((tokenizer.merges))
    }


@app.post("/load")
def load_tokenizer():
    try:
        tokenizer.load("tokenizer.json")
        global is_trained
        is_trained=True
        return {
            "message" : "Tokenizer loaded successfully",
            "num_merges" : len(tokenizer.merges)
        }
    except FileNotFoundError:
        raise HTTPException(
            status_code=404,
            detail="Tokenizer file not found. Train first."
        )

@app.post("/decode")
def decode_text(request: DecodeRequest):
    if not is_trained:
        raise HTTPException(
            status_code=400,
            detail="Tokenizer has not been trained."
        )

    decoded = tokenizer.decode(
        request.ids,
        skip_special_tokens=True
    )

    return {
        "message": decoded
    }

@app.get("/vocab")
def text_vocab():
    if not is_trained:
        raise HTTPException(
            status_code=400,
            detail="Tokenizer has not been trained."
        )
    vocabulary={}
    for i,j in tokenizer.vocab.items():
        vocabulary[i.hex()]=j
    return {
    "vocab_size": len(tokenizer.vocab),
    "vocabulary": vocabulary
    }

@app.get("/merges")
def get_merges():
    if not is_trained:
        raise HTTPException(
            status_code=400,
            detail="Tokenizer has not been trained."
        )
    merges=[]
    for pair in tokenizer.merges:
        merges.append({"first": pair[0].hex(),
                       "second": pair[1].hex()})
    return merges
    
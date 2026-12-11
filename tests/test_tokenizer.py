from tokenizer.core import MiniBPE

with open("data/input.txt","r",encoding="utf-8") as f:
    text=f.read()

def test_basic_encode_decode():
    t1=MiniBPE(num_merges=10)
    t1.train(text)

    tokens,ids=t1.encode(text)
    decoded=t1.decode(ids)
    assert decoded==text

def test_unicode_encode_decode():
    text= "Hello 😊! Python 3.13 — नमस्ते"
    t1=MiniBPE(num_merges=10)
    t1.train(text)

    tokens,ids=t1.encode(text)
    decoded=t1.decode(ids)
    assert decoded==text

def test_whitespaces_encode_decode():
    text = "Hello   World!\nPython\tBPE\n\nTokenizer"
    t1=MiniBPE(num_merges=10)
    t1.train(text)

    tokens,ids=t1.encode(text)
    decoded=t1.decode(ids)
    assert decoded==text

def test_save_load_consistency(tmp_path):
    t1=MiniBPE(num_merges=10)
    t1.train(text)
    path=tmp_path/"test_tokenizer.json"
    t1.save(path)

    t2=MiniBPE(num_merges=10)
    t2.load(path)

    tokens1,ids1=t1.encode(text)
    tokens2,ids2=t2.encode(text)

    assert ids1==ids2
    assert t2.decode(ids2)==text

def test_unseen_text_encode_decode():
    t1=MiniBPE(num_merges=10)
    t1.train(text)
    sample = "Artificial Intelligence is fascinating!"

    tokens,ids=t1.encode(sample)
    decoded=t1.decode(ids)
    assert decoded==sample

def test_empty_string():
    text = ""
    t1=MiniBPE(num_merges=10)
    t1.train(text)

    tokens,ids=t1.encode(text)
    decoded=t1.decode(ids)
    assert decoded==text
    assert tokens==[]
    assert ids==[]

def test_repeated_characters():
    text = "aaaaaaaaa"
    t1=MiniBPE(num_merges=10)
    t1.train(text)

    tokens,ids=t1.encode(text)
    decoded=t1.decode(ids)
    assert decoded==text

def test_special_characters():
    text = "Hello!!! @#$%^&*() []{} <> / ?"
    t1=MiniBPE(num_merges=10)
    t1.train(text)

    tokens,ids=t1.encode(text)
    decoded=t1.decode(ids)
    assert decoded==text
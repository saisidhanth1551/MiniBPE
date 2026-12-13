from tokenizer.core import MiniBPE
def main():
    try:
        choice=int(input("Enter 1 for Train or 2 for Load: "))
    except ValueError:
        print("Enter Integer 1 or 2..")
        raise SystemExit

    tokenizer=MiniBPE(num_merges=10)
    if choice==1:
        try:
            with open("data/input.txt","r",encoding="utf-8") as f:
                text=f.read()
        except FileNotFoundError:
            print("Training file does not exist..")
            raise SystemExit

        if not text.strip():
            print("Empty text")
            raise SystemExit
        tokenizer.train(text)

        tokenizer.save("tokenizer.json")

    elif choice==2:
        try:
            tokenizer.load("tokenizer.json")
        except FileNotFoundError:
            print("File not present.Train first")
            raise SystemExit

    else:
        print("Invalid Choice")
        raise SystemExit

    original=input("Enter text: ")
    tokens,ids=tokenizer.encode(original,add_bos=True,add_eos=True)
    decoded=tokenizer.decode(ids,skip_special_tokens=True)
    print("Original: ",original)
    print("Tokens: ",tokens)
    print("IDs: ",ids)
    print("Decoded: ",decoded)
    print("Match: ",original==decoded)

if __name__ == "__main__":
    main()
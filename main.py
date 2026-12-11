from tokenizer.core import MiniBPE
def main():
    choice=int(input("Enter 1 for Train or 2 for Load: "))

    tokenizer=MiniBPE(num_merges=10)
    if choice==1:
        with open("data/input.txt","r",encoding="utf-8") as f:
            text=f.read()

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
    tokens,ids=tokenizer.encode(original)
    decoded=tokenizer.decode(ids)
    print("Original: ",original)
    print("Tokens: ",tokens)
    print("IDs: ",ids)
    print("Decoded: ",decoded)
    print("Match: ",original==decoded)

if __name__ == "__main__":
    main()
export const SAMPLE_CORPORA = [
  {
    id: 'input-txt',
    label: 'data/input.txt',
    description: 'Default repository training corpus',
    text: 'low lower lowest\nnewer newest\nlow low lower\nwider wider',
  },
  {
    id: 'unicode',
    label: 'Unicode & Emoji',
    description: 'Multi-byte UTF-8 test from pytest suite',
    text: 'Hello 😊! Python 3.13 — नमस्ते',
  },
  {
    id: 'whitespace',
    label: 'Whitespace',
    description: 'Spaces, tabs, and newlines',
    text: 'Hello   World!\nPython\tBPE\n\nTokenizer',
  },
  {
    id: 'repeated',
    label: 'Repeated Chars',
    description: 'High compression demo',
    text: 'aaaaaaaaa bbbbbbb abababab lower lower lowest',
  },
  {
    id: 'code',
    label: 'Python Snippet',
    description: 'Short code structure',
    text: 'def merge(pair, vocab):\n    return vocab.get(pair, 0)\n\nfor item in vocab:\n    print(item)',
  },
]

export const QUICK_ENCODE_SAMPLES = [
  { label: 'Repo sample', text: 'low lower lowest newer newest wider' },
  { label: 'Unseen text', text: 'Artificial Intelligence is fascinating!' },
  { label: 'Unicode', text: 'Hello 😊! Python 3.13 — नमस्ते' },
  { label: 'Whitespace', text: 'Hello   World!\nPython\tBPE' },
]

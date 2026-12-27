# Windows shim for WeTextProcessing (pynini has no Windows wheels).
# Narration scripts are pre-normalized (numbers/units written out), so identity is fine.
class Normalizer:
    def __init__(self, *args, **kwargs):
        pass

    def normalize(self, text):
        return text

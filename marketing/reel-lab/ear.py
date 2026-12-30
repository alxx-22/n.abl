"""python -I ear.py <model folder> <sound.wav> [more.wav ...] [--is "a wine glass being tapped" ...]
A listener for when nobody can hear it. It answers two questions about a set of sounds:
  1. Do any two sound alike? 1.00 is the same sound. Over .80 is the same button being pressed twice.
  2. With --is: how well does each sound match a description?
The model is LAION's CLAP (Apache 2.0). The folder needs audio_model_quantized.onnx, text_model_quantized.onnx and tokenizer.json from huggingface.co/Xenova/clap-htsat-unfused."""
import sys, numpy as np, soundfile as sf, librosa, onnxruntime as ort
SR = 48000
class Ear:
    def __init__(self, d):
        o = ort.SessionOptions(); o.intra_op_num_threads = 2; o.log_severity_level = 3
        self.a, self.t = (ort.InferenceSession(f'{d}/{k}_model_quantized.onnx', o, providers=['CPUExecutionProvider']) for k in ('audio', 'text'))
        from tokenizers import Tokenizer
        self.k = Tokenizer.from_file(d + '/tokenizer.json'); self.fb = librosa.filters.mel(sr=SR, n_fft=1024, n_mels=64, fmin=50, fmax=14000, htk=False, norm='slaney')
    def sound(self, x):                                                # x: mono, 48 kHz. Repeated to fill ten seconds, the way the model was taught
        x = np.asarray(x, np.float32); x = x / (np.abs(x).max() + 1e-9); n = 10 * SR; x = np.tile(x, max(1, n // len(x)))[:n]; x = np.pad(x, (0, n - len(x)))
        S = np.abs(librosa.stft(x, n_fft=1024, hop_length=480, window='hann', center=True, pad_mode='reflect')) ** 2; m = 10 * np.log10(np.maximum(self.fb @ S, 1e-10)).T[None, None].astype(np.float32)
        f = {i.name: (m if i.name == 'input_features' else np.zeros((1, 1), bool)) for i in self.a.get_inputs()}; v = self.a.run(None, f)[0][0]; return v / np.linalg.norm(v)
    def words(self, s):
        e = self.k.encode(s); f = dict(input_ids=np.array([e.ids], np.int64), attention_mask=np.array([e.attention_mask], np.int64)); v = self.t.run(None, {i.name: f[i.name] for i in self.t.get_inputs()})[0][0]; return v / np.linalg.norm(v)
def load(p): x, r = sf.read(p, always_2d=True); x = x.mean(1); return librosa.resample(x, orig_sr=r, target_sr=SR) if r != SR else x
if __name__ == '__main__':
    A = sys.argv[1:]; W = A[A.index('--is') + 1:] if '--is' in A else []; F = A[1:A.index('--is')] if W else A[1:]; E = Ear(A[0]); V = np.array([E.sound(load(f)) for f in F]); N = [f.split('/')[-1][:44] for f in F]
    M = V @ V.T; P = sorted(((M[i, j], N[i], N[j]) for i in range(len(F)) for j in range(i)), reverse=True); print('most alike'); [print(f'  {s:.2f}  {a}  =  {b}') for s, a, b in P[:15]]
    if W:
        X = V @ np.array([E.words(w) for w in W]).T; print('sounds like')
        for n, r in zip(N, X): print(f'  {n:46s}', '  '.join(f'{v:.2f} {w}' for v, w in sorted(zip(r, W), reverse=True)[:3]))

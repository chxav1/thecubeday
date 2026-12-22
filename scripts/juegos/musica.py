"""Música de los juegos: composición propia, tocada con instrumentos muestreados.

Hace falta:  pip install tinysoundfont numpy  y ffmpeg
             GeneralUser-GS.sf2 (https://github.com/mrbumpy409/GeneralUser-GS, música comercial permitida)
Uso:         python musica.py ruta/GeneralUser-GS.sf2 [carrera|carrera_estrella|catatumbo|catatumbo_estrella ...]

Cada tema es un bucle perfecto: se tocan dos vueltas y se guarda la segunda, con las colas de la primera ya dentro.
El mp3 lleva un poco más por cada lado y el juego repite un trozo de longitud exacta (ver `pistas` en audio.js).
"""
import subprocess, sys, random, pathlib
import numpy as np, tinysoundfont

SR, MARGEN = 44100, 0.25
RAIZ = pathlib.Path(__file__).resolve().parents[2] / 'games'
# instrumento: (banco, programa, dB respecto a la melodía, panorama 0-127, reverberación). El volumen real se ajusta solo al medir cada pista
INST = {
    'arpa': (0, 46, 0, 52, .30), 'arpa2': (0, 46, -9, 88, .34), 'cuatro': (8, 24, -9, 86, .16), 'bajo': (0, 32, -9, 62, .06),
    'bandola': (0, 25, 0, 44, .20), 'acordeon': (0, 21, 0, 54, .22), 'acordeon2': (8, 21, -6, 84, .24), 'guitarra': (0, 24, -2, 40, .20),
    'marimba': (0, 12, 0, 48, .28), 'furro': (8, 116, -12, 60, .08), 'consola': (0, 80, -8, 72, .14), 'trompeta': (0, 56, -6, 44, .28),
    'bajoel': (0, 33, -9, 62, .04), 'electrica': (0, 29, -8, 92, .14), 'percu': (128, 0, -8, 64, .10), 'maracas': (128, 0, -12, 80, .08),
}
ACORDES = {
    'Em': (40, 64, 67, 71), 'Am': (45, 64, 69, 72), 'B7': (47, 63, 66, 69), 'G': (43, 62, 67, 71), 'D7': (38, 62, 66, 72), 'C': (48, 64, 67, 72),
    'E': (40, 64, 68, 71), 'D': (38, 62, 66, 69), 'A': (45, 64, 69, 73), 'B': (47, 63, 66, 71),
    'Gm': (43, 62, 67, 70), 'Cm': (48, 63, 67, 72), 'F': (41, 65, 69, 72), 'Bb': (46, 62, 65, 70), 'Eb': (39, 63, 67, 70), 'D7m': (38, 62, 66, 69),
}


def filtra(x, curva):
    N = 1 << int(np.ceil(np.log2(len(x)))); g = curva(np.fft.rfftfreq(N, 1 / SR)).reshape((-1,) + (1,) * (x.ndim - 1))
    return np.fft.irfft(np.fft.rfft(x, N, 0) * g, N, 0)[:len(x)]


def fuerza(x):
    """Volumen percibido de una pista mientras suena: sin silencios y con los graves contando menos."""
    m = filtra(x.mean(1), lambda f: f ** 2 / (f ** 2 + 220 ** 2))
    r = np.sqrt((m[:len(m) // 8820 * 8820].reshape(-1, 8820) ** 2).mean(1)); return np.median(r[r > r.max() * .1])


class Tema:
    """Compases de seis corcheas. `pon(instrumento, corchea, nota, corcheas que dura, fuerza)`."""
    def __init__(self, compases, bpm, semilla):
        self.n, self.c = compases * 6, 30 / bpm
        self.ev, self.az = [], random.Random(semilla)

    def pon(self, ins, t, nota, dur, vel, fijo=False):
        if not nota: return
        j = 0 if fijo else self.az.gauss(0, .0035)
        self.ev.append((ins, t % self.n * self.c + j, nota, dur * self.c, max(1, min(127, int(vel + (0 if fijo else self.az.gauss(0, 5)))))))

    def melodia(self, ins, compas, frases, vel=92, sube=0, liga=1.6, voz2=None):
        for i, (ac, notas) in enumerate(frases):
            for k, m in enumerate(notas):
                if not m: continue
                t, s = (compas + i) * 6 + k, 1
                while k + s < 6 and not notas[k + s]: s += 1  # la nota dura hasta la siguiente
                self.pon(ins, t, m + sube, max(liga, s * .92) if s > 1 else liga, vel + (9 if k in (0, 3) else 0))
                if voz2:  # segunda voz: la nota del acorde que queda justo debajo
                    abajo = max(p + 12 * o for p in ACORDES[ac][1:] for o in range(-1, 4) if p + 12 * o <= m - 3)
                    self.pon(voz2, t, abajo + sube, max(liga, s * .92) if s > 1 else liga, vel - 12)

    def cuatro(self, compas, acordes, vel=70, trancado=(2, 5)):
        """Rasgueo de joropo: las seis corcheas, abajo y arriba, con golpe seco en `trancado`."""
        for i, ac in enumerate(acordes):
            notas = ACORDES[ac][1:]; notas = notas + (notas[0] + 12,)
            for k in range(6):
                seco, v = k in trancado, vel + (16 if k in (0, 3) else 0) + (12 if k in trancado else 0)
                for q, m in enumerate(notas if k % 2 == 0 else notas[::-1]):
                    self.pon('cuatro', (compas + i) * 6 + k + q * .045, m, .22 if seco else .95, v - q * 3)

    # ---------------------------------------------------------------- render
    def suena(self, sf2):
        largo = self.n * self.c; pistas = {}
        for ins in {e[0] for e in self.ev}:
            banco, prog, nivel, pan, rev = INST[ins]
            s = tinysoundfont.Synth(samplerate=SR, gain=-6); f = s.sfload(sf2)
            s.program_select(0, f, banco, prog, banco == 128); s.control_change(0, 10, pan)
            cola = []
            for vuelta in range(2):
                for _, t, m, d, v in (e for e in self.ev if e[0] == ins):
                    a = max(0, t + vuelta * largo); cola += [(int(a * SR), 1, m, v), (int((a + d) * SR), 0, m, 0)]
            cola.sort(key=lambda e: (e[0], e[1])); total, ahora, trozos = int(2 * largo * SR) + 1, 0, []
            for a, on, m, v in cola + [(total, 2, 0, 0)]:
                a = min(a, total)
                if a > ahora: trozos.append(np.frombuffer(bytes(s.generate(a - ahora)), np.float32).reshape(-1, 2).copy()); ahora = a
                if on == 1: s.noteon(0, m, v)
                elif on == 0: s.noteoff(0, m)
            p = np.concatenate(trozos); pistas[ins] = (p * 10 ** (nivel / 20) / fuerza(p), rev)
        seco, mojado = sum(p for p, _ in pistas.values()), sum(p * r for p, r in pistas.values())
        # sala pequeña: ruido que se apaga en medio segundo, distinto en cada oído
        g = np.random.default_rng(4); n = int(.55 * SR); ir = g.standard_normal((n, 2)) * np.exp(-np.arange(n) / (.11 * SR))[:, None]; ir[:int(.012 * SR)] = 0
        ir = np.apply_along_axis(lambda x: np.convolve(x, np.ones(5) / 5, 'same'), 0, ir); ir /= np.sqrt((ir ** 2).sum(0))
        N = 1 << int(np.ceil(np.log2(len(seco) + n))); eco = np.fft.irfft(np.fft.rfft(mojado, N, 0) * np.fft.rfft(ir, N, 0), N, 0)[:len(seco)]
        x = seco + eco * 1.6
        # fuera lo que un móvil no puede dar, compresión suave y a volumen
        x = filtra(x, lambda f: f ** 4 / (f ** 4 + 70 ** 4))
        x /= np.sqrt((x ** 2).mean()); x = np.tanh(x * .22) / 1.15
        a = int(largo * SR); m = int(MARGEN * SR); vuelta = x[a:2 * a]
        return np.concatenate([vuelta[-m:], vuelta, vuelta[:m]]), largo


def carrera():
    """Joropo recio en mi menor: vuelta de pajarillo, parte en sol mayor y repique de bandola con arpa."""
    T = Tema(48, 206, 1)
    A = [('Em', (83, 88, 83, 79, 76, 79)), ('Am', (81, 84, 88, 84, 81, 76)), ('B7', (78, 81, 83, 87, 83, 81)), ('B7', (78, 75, 71, 75, 78, 81)),
         ('Em', (79, 0, 83, 88, 0, 91)), ('Am', (88, 0, 84, 81, 0, 84)), ('B7', (83, 81, 78, 75, 78, 81)), ('B7', (83, 0, 0, 71, 75, 78)),
         ('Em', (76, 79, 83, 79, 88, 83)), ('Am', (84, 81, 88, 84, 93, 88)), ('B7', (90, 87, 83, 81, 78, 75)), ('B7', (78, 81, 83, 87, 90, 87)),
         ('Em', (88, 0, 88, 86, 83, 79)), ('Am', (81, 84, 81, 76, 81, 84)), ('B7', (83, 87, 83, 81, 78, 75)), ('Em', (76, 0, 0, 74, 79, 81))]
    B = [('G', (83, 0, 86, 91, 0, 86)), ('G', (83, 79, 83, 86, 83, 79)), ('D7', (81, 0, 84, 90, 0, 84)), ('D7', (81, 78, 81, 84, 81, 78)),
         ('D7', (86, 84, 81, 78, 81, 84)), ('D7', (90, 0, 86, 84, 81, 78)), ('G', (79, 83, 86, 91, 86, 83)), ('G', (79, 0, 0, 79, 81, 83)),
         ('C', (84, 0, 88, 91, 0, 88)), ('G', (86, 83, 79, 83, 86, 91)), ('D7', (90, 86, 84, 81, 84, 86)), ('G', (83, 0, 79, 74, 79, 83)),
         ('C', (84, 88, 84, 79, 84, 88)), ('G', (86, 91, 86, 83, 79, 83)), ('B7', (87, 83, 81, 78, 81, 83)), ('B7', (87, 0, 90, 87, 83, 81))]
    C = [('Em', (64, 0, 67, 71, 0, 67)), ('Am', (69, 0, 72, 76, 0, 72)), ('B7', (71, 75, 78, 81, 78, 75)), ('B7', (71, 0, 69, 66, 63, 66)),
         ('Em', (64, 67, 71, 76, 71, 67)), ('Am', (72, 0, 69, 64, 0, 69)), ('B7', (71, 69, 66, 63, 66, 69)), ('B7', (71, 0, 0, 59, 63, 66))]
    T.melodia('arpa', 0, A, 94); T.melodia('arpa', 16, B, 96); T.melodia('bandola', 32, C + C, 98)
    T.melodia('arpa2', 8, A[8:], 64, sube=-12); T.melodia('arpa2', 24, B[8:], 66, sube=-12); T.melodia('arpa', 40, C, 92, sube=24)
    for i, (ac, _) in enumerate(C):  # arpegio de arpa detrás de la bandola
        n = ACORDES[ac][1:]
        for k, q in enumerate((0, 1, 2, 3, 2, 1)): T.pon('arpa2', (32 + i) * 6 + k, (n + (n[0] + 12,))[q] + 12, 1.4, 66)
    ac = [a for a, _ in A + B + C + C]; T.cuatro(0, ac)
    for i, a in enumerate(ac):
        r = ACORDES[a][0]; corte = i % 16 == 15
        if i % 4 == 3 and not corte: golpes = ((0, 0, 2.6), (3, 7, 2.6))  # cada cuatro compases el bajo se cruza a dos
        else: golpes = ((0, 0, 3.4), (4, 7 if r < 45 else -5, 1.7))
        for k, d, l in golpes: T.pon('bajo', i * 6 + k, r + d, l, 100); T.pon('arpa2', i * 6 + k, r + d + 12, l, 58)
        for k in range(6): T.pon('maracas', i * 6 + k, 70, .5, (104, 62, 84, 96, 62, 84)[k])
        if i % 8 == 7:
            for k in range(6): T.pon('maracas', i * 6 + k + .5, 70, .4, 60 + k * 6)
        T.pon('percu', i * 6, 36, 1, 66)
        if i >= 16: T.pon('percu', i * 6 + 4, 76 if i < 32 else 77, .5, 48)
    return T


def carrera_estrella():
    """Invencible: mi mayor, más rápido, arpa y consola a la vez con bombo en cada negra."""
    T = Tema(8, 238, 2)
    M = [('E', (88, 0, 88, 83, 88, 92)), ('D', (86, 0, 86, 81, 86, 90)), ('A', (85, 88, 93, 88, 85, 81)), ('B', (87, 83, 87, 90, 87, 83)),
         ('E', (92, 88, 83, 88, 92, 95)), ('D', (93, 90, 86, 90, 86, 81)), ('A', (85, 0, 88, 93, 0, 88)), ('B', (90, 87, 90, 92, 93, 95))]
    T.melodia('arpa', 0, M, 108); T.melodia('consola', 0, M, 96, liga=.8); T.melodia('trompeta', 0, [(a, (n[0], 0, 0, n[3], 0, 0)) for a, n in M], 96, sube=-12)
    T.cuatro(0, [a for a, _ in M], 84)
    for i, (a, _) in enumerate(M):
        r, n = ACORDES[a][0], ACORDES[a][1:]
        for k in range(6):
            T.pon('bajoel', i * 6 + k, r + (12 if k % 2 else 0), .8, 104); T.pon('maracas', i * 6 + k, 70, .5, 104 if k % 2 == 0 else 78)
            for h in range(2): T.pon('consola', i * 6 + k + h / 2, n[(k * 2 + h) % 3] + 12, .4, 58)
        for k in (0, 2, 4): T.pon('percu', i * 6 + k, 36, 1, 104)
        T.pon('percu', i * 6 + 4, 38, 1, 82); T.pon('percu', i * 6 + 1, 42, .3, 60); T.pon('percu', i * 6 + 3, 42, .3, 60); T.pon('percu', i * 6 + 5, 46, .5, 66)
    T.pon('percu', 0, 49, 6, 92)
    return T


def gaita(T, i, a, lleno=True):
    """Base de gaita en un compás: furro en los dos pulsos, tambora, charrasca y bajo."""
    r, t = ACORDES[a][0], i * 6
    for k in (0, 3): T.pon('furro', t + k, 38 if k == 0 else 43, 1.6, 104 if k == 0 else 84)
    T.pon('bajo', t, r, 2.6, 102); T.pon('bajo', t + 3, r + (7 if r < 45 else -5), 1.7, 92); T.pon('bajo', t + 5, r, .9, 78)
    for k, m, v in ((0, 74, 88), (2, 73, 70), (3, 73, 84), (5, 73, 70)): T.pon('maracas', t + k, m, .8, v)
    if lleno:
        for k, m, v in ((2, 45, 74), (3, 41, 88), (5, 45, 80)): T.pon('percu', t + k, m, .8, v)
        for k in (1, 4): T.pon('percu', t + k, 37, .4, 58)


def catatumbo():
    """Gaita en sol menor: copla de guitarra y acordeón, coro a dos voces y travesía de marimba con tormenta."""
    T = Tema(48, 208, 3)
    A = [('Gm', (74, 0, 74, 79, 0, 82)), ('Gm', (81, 79, 78, 79, 0, 74)), ('D7', (75, 0, 74, 72, 0, 69)), ('D7', (72, 74, 72, 69, 66, 69)),
         ('D7', (72, 0, 75, 74, 0, 72)), ('D7', (69, 72, 78, 81, 78, 75)), ('Gm', (79, 0, 82, 79, 0, 74)), ('Gm', (70, 0, 0, 74, 77, 78)),
         ('Cm', (79, 0, 79, 84, 0, 82)), ('Cm', (79, 75, 79, 84, 0, 79)), ('Gm', (82, 0, 79, 74, 0, 79)), ('Gm', (82, 81, 79, 74, 70, 74)),
         ('D7', (78, 0, 81, 84, 0, 81)), ('D7', (78, 75, 74, 72, 69, 66)), ('Gm', (67, 0, 70, 74, 0, 70)), ('Gm', (79, 0, 0, 74, 75, 77))]
    B = [('Cm', (84, 0, 84, 87, 0, 84)), ('F', (81, 0, 84, 89, 0, 84)), ('Bb', (86, 0, 82, 77, 0, 82)), ('Bb', (86, 89, 86, 82, 77, 74)),
         ('Cm', (75, 79, 84, 87, 84, 79)), ('D7', (86, 0, 84, 81, 78, 81)), ('Gm', (82, 0, 79, 74, 0, 79)), ('Gm', (82, 0, 86, 82, 79, 82)),
         ('Cm', (84, 87, 84, 79, 84, 87)), ('F', (89, 0, 87, 84, 81, 84)), ('Bb', (86, 0, 89, 86, 82, 86)), ('Bb', (89, 86, 82, 77, 82, 86)),
         ('Cm', (87, 0, 84, 79, 0, 84)), ('D7', (86, 84, 81, 78, 81, 84)), ('Gm', (82, 79, 74, 70, 74, 79)), ('Gm', (79, 0, 0, 0, 0, 0))]
    C = [('Gm', (79, 82, 86, 82, 79, 74)), ('F', (77, 81, 84, 81, 77, 72)), ('Eb', (75, 79, 82, 79, 75, 70)), ('D7m', (74, 78, 81, 84, 81, 78))]
    T.melodia('guitarra', 0, A[:8], 100); T.melodia('acordeon', 8, A[8:], 92, liga=.95); T.melodia('guitarra', 8, A[8:], 74, sube=-12)
    T.melodia('acordeon', 16, B, 98, liga=.95, voz2='acordeon2')
    for v in range(4): T.melodia('marimba', 32 + v * 4, C, 92 + v * 4)
    largas = [('Gm', 86), ('F', 84), ('Eb', 82), ('D7m', 81), ('Gm', 91), ('F', 89), ('Eb', 87), ('D7m', 90)]
    T.melodia('acordeon', 40, [(a, (m, 0, 0, 0, 0, 0)) for a, m in largas], 80, voz2='acordeon2'); T.melodia('guitarra', 36, C, 78, sube=-12); T.melodia('guitarra', 44, C, 84, sube=-12)
    ac = [a for a, _ in A + B + C * 4]; T.cuatro(0, ac, 64, trancado=(1, 4))
    for i, a in enumerate(ac): gaita(T, i, a, not (i < 4 or 32 <= i < 36))
    for i in (15, 31, 39, 47):
        for k in range(6): T.pon('percu', i * 6 + k, 45 if k < 3 else 41, .8, 70 + k * 8)
    for i in (16, 40): T.pon('percu', i * 6, 49, 8, 70)
    return T


def catatumbo_estrella():
    """¡CATATUMBO!: la gaita se enchufa; guitarra eléctrica, acordeón y consola en escalera."""
    T = Tema(8, 236, 4)
    M = [('Gm', (79, 82, 86, 91, 86, 82)), ('Eb', (79, 82, 87, 91, 87, 82)), ('F', (81, 84, 89, 93, 89, 84)), ('D7m', (78, 81, 86, 90, 86, 81)),
         ('Gm', (91, 0, 86, 82, 86, 91)), ('Eb', (94, 0, 91, 87, 91, 94)), ('F', (93, 89, 84, 89, 93, 96)), ('D7m', (90, 86, 90, 93, 90, 86))]
    T.melodia('acordeon', 0, M, 104, liga=.9, voz2='acordeon2'); T.melodia('consola', 0, M, 100, liga=.7); T.cuatro(0, [a for a, _ in M], 80, trancado=(1, 4))
    for i, (a, _) in enumerate(M):
        r = ACORDES[a][0]; gaita(T, i, a)
        for k in range(6): T.pon('bajoel', i * 6 + k, r + (12 if k % 3 == 2 else 0), .8, 104)
        for k, l in ((0, 2.6), (3, 1.7), (5, .8)):
            for d in (12, 19, 24): T.pon('electrica', i * 6 + k, r + d, l, 92)
        for k in (0, 3): T.pon('percu', i * 6 + k, 36, 1, 108)
        T.pon('percu', i * 6 + 3, 38, 1, 84)
    T.pon('percu', 0, 49, 6, 96)
    return T


SALE = {'carrera': 'carrera/musica/joropo.mp3', 'carrera_estrella': 'carrera/musica/estrella.mp3', 'catatumbo': 'catatumbo/musica/gaita.mp3', 'catatumbo_estrella': 'catatumbo/musica/estrella.mp3'}
if __name__ == '__main__':
    for nombre in sys.argv[2:] or SALE:
        x, largo = globals()[nombre]().suena(sys.argv[1]); f = RAIZ / SALE[nombre]; f.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', str(f)], input=x.astype(np.float32).tobytes(), check=True)
        print(f'{nombre}: bucle {largo:.6f} s, pico {abs(x).max():.2f}, {f.stat().st_size // 1024} KB')

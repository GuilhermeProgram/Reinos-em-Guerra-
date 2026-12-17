// Papel de mapa antigo, escuro: é o "mundo ainda não descoberto" do 2D e do 3D.
// Ladrilho de 512 px que repete sem emenda (as manchas e fibras passam para o outro lado da borda).

export function criarPapel() {
    const N = 512, c = document.createElement("canvas"); c.width = c.height = N;
    const g = c.getContext("2d");
    const img = g.createImageData(N, N);
    let a = 12345;
    const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    for (let i = 0; i < N * N; i++) {
        const v = (rnd() - 0.5) * 10;
        img.data[i * 4] = 38 + v; img.data[i * 4 + 1] = 33 + v; img.data[i * 4 + 2] = 26 + v * 0.8; img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    // manchas grandes (umidade, tempo) e fibras do papel; repetem do outro lado da borda para não ter emenda
    const volta = (x, y, f) => { for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) f(x + dx, y + dy); };
    for (let i = 0; i < 70; i++) {
        const x = rnd() * N, y = rnd() * N, r = 30 + rnd() * 90, claro = rnd() < 0.45;
        volta(x, y, (px, py) => {
            const gr = g.createRadialGradient(px, py, 0, px, py, r);
            gr.addColorStop(0, claro ? "rgba(120,104,78,0.10)" : "rgba(8,6,4,0.16)"); gr.addColorStop(1, "rgba(0,0,0,0)");
            g.fillStyle = gr; g.fillRect(px - r, py - r, r * 2, r * 2);
        });
    }
    g.lineCap = "round";
    for (let i = 0; i < 520; i++) {
        const x = rnd() * N, y = rnd() * N, l = 5 + rnd() * 14, an = rnd() * Math.PI;
        g.strokeStyle = rnd() < 0.5 ? "rgba(150,128,96,0.07)" : "rgba(5,4,2,0.12)"; g.lineWidth = 0.7;
        volta(x, y, (px, py) => { g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(an) * l, py + Math.sin(an) * l); g.stroke(); });
    }
    return c;
}

// Guarda as configurações no próprio aparelho (localStorage).
const CHAVE = "reinos-em-guerra:configuracoes";

export function carregar() {
    return localStorage.getItem(CHAVE);
}

export function salvar(json) {
    localStorage.setItem(CHAVE, json);
}

export const THEME_KEY = "planejador-theme";

/** Roda antes da primeira pintura, para a página não piscar no tema errado. */
export const themeScript = `(()=>{try{var t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch{}})()`;

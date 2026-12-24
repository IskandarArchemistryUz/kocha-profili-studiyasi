/** Umumiy uslubni (ds2: shrift va ranglar) alohida havola bilan yuklaydi. Toʻgʻridan-toʻgʻri `import` qilinsa, yigʻuvchi uni
    umumiy boʻlakka ajratadi va Master rejada main.css dan keyin yuklanib, uning qoidalarini bosib ketadi. */
import ds2 from '../ds2.css?url';
export const asosUslub = (): Promise<void> => new Promise(ok => {
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = ds2; l.onload = l.onerror = () => ok(); document.head.append(l);
});

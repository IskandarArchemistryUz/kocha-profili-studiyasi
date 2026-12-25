/** Ilova ichidagi brauzerlar (Instagram, Telegram, Facebook, Chrome iOS…) va kengaytmalar oʻzi qoʻshadigan skript xatolari.
 *  Ular bizning koddan emas — egasi panelidagi «Xatolar»ga yozilmaydi. */
const FOREIGN_ERR = /WebViewJavascriptBridge|__gCrWeb|__firefox__|_AutofillCallbackHandler|instantSearchSDKJSBridge|ucapi|MetaMask|zaloJSV2/i;

/** Brauzerning ogohlantirishi, xato emas: oʻlcham kuzatuvchisi qolgan ishini keyingi kadrda bajaradi, foydalanuvchi hech narsa sezmaydi.
 *  25.12: har loyihada alohida qator boʻlib, paneldagi haqiqiy xatolarni koʻmib yuborardi. */
const ZARARSIZ = /ResizeObserver loop (completed with undelivered notifications|limit exceeded)/i;

export const isForeignErr = (m: string): boolean => FOREIGN_ERR.test(m) || ZARARSIZ.test(m);

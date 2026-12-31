const site = document.getElementById("site"), msg = document.getElementById("msg");
chrome.storage.local.get({ site: "http://localhost:3210" }).then((c) => { site.value = c.site; });
document.getElementById("ir").onclick = async () => {
  let base; try { base = new URL(site.value); if (!/^https?:$/.test(base.protocol)) throw 0; } catch { msg.textContent = "Confira o endereço da Adora."; return; }
  await chrome.storage.local.set({ site: base.origin });
  const [aba] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!/^https?:/.test(aba?.url ?? "")) { msg.textContent = "Esta página não pode ser capturada."; return; }
  let texto = ""; try { const [r] = await chrome.scripting.executeScript({ target: { tabId: aba.id }, func: () => String(getSelection()).slice(0, 3000) }); texto = r.result || ""; } catch { /* páginas protegidas do navegador */ }
  const u = new URL("/capturas", base.origin); u.search = new URLSearchParams({ url: aba.url, titulo: (aba.title || "").slice(0, 200), texto });
  chrome.tabs.create({ url: u.href });
};

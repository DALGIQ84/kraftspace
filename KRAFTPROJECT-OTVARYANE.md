# Отваряне на файл .kraftspace с двоен клик в KRAFTPROJECT

KRAFTSPACE записва всеки обект като файл `Клиент - адрес.kraftspace` в папката на клиента (бутон 💾).
На компа KRAFTSPACE се ползва като таб в KRAFTPROJECT. За да се отваря с двоен клик, **KRAFTPROJECT**
трябва да се регистрира в Windows за `.kraftspace` и да подаде файла на таба KRAFTSPACE. KRAFTSPACE (от v46) вече приема файла.

## 1. manifest на KRAFTPROJECT
```json
"file_handlers": [{
  "action": "./",
  "accept": { "application/x-kraftspace": [".kraftspace"] },
  "icons": [{ "src": "https://dalgiq84.github.io/kraftspace/icons/kraftspace-512.png", "sizes": "512x512", "type": "image/png" }],
  "launch_type": "single-client"
}]
```
(по-сигурно: копирай иконата в KRAFTPROJECT и дай локален път)

## 2. При стартиране на KRAFTPROJECT
```js
if ('launchQueue' in window) launchQueue.setConsumer(async p => {
  const h = (p.files || [])[0]; if (!h) return;
  openTab('kraftspace');                       // покажи таба KRAFTSPACE (както се казва функцията при вас)
  const fr = document.querySelector('iframe[src*="kraftspace"]');
  const send = () => fr.contentWindow.postMessage({ type: 'kraftspace-open', handle: h }, location.origin);
  // KRAFTSPACE праща {type:'kraftspace-ready'} към родителя, когато е зареден
  if (fr.dataset.ready) send(); else addEventListener('message', function m(e) {
    if (e.data && e.data.type === 'kraftspace-ready') { fr.dataset.ready = 1; removeEventListener('message', m); send(); }
  });
});
addEventListener('message', e => { if (e.data && e.data.type === 'kraftspace-ready') { const fr = document.querySelector('iframe[src*="kraftspace"]'); if (fr) fr.dataset.ready = 1; } });
```
Подава се самият `handle` (не само файла) – така 💾 в KRAFTSPACE записва обратно в същия файл.
KRAFTPROJECT и KRAFTSPACE са на един сайт (dalgiq84.github.io), затова съобщението минава.

## 3. На компа, еднократно
Махни KRAFTPROJECT като приложение и го инсталирай наново (за да види Windows новия manifest).
Първия двоен клик на `.kraftspace` → Chrome пита „Да се отвори ли с KRAFTPROJECT?“ → отметни „Запомни“ → Разреши.

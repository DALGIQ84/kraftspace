# Файл .kspace – стаи от KRAFTSPACE към KRAFTPLAN

KRAFTSPACE (dalgiq84.github.io/kraftspace/) прави файл `.kspace` (JSON, UTF-8) от „Меню → Към KRAFTPLAN…“.
При „Сподели…“ на Android файлът идва като **`.kspace.txt`** (Android споделя само познати типове) – съдържанието е същото. Вносът в KRAFTPLAN трябва да приема `.kspace`, `.txt` и `.json` и да разпознава файла по `"format": "kraftspace-rooms"`.
Форматът е направен така, че да съвпада с `P.room` в KRAFTPLAN – вносът е почти директно копиране.

```json
{
  "format": "kraftspace-rooms",
  "v": 1,
  "app": "KRAFTSPACE",
  "created": "2026-12-04T21:40:00.000Z",
  "project": { "id": "mxdq9vp7kfu6q", "title": "Иванов – ул. Примерна 1", "client": "Иванов", "phone": "", "address": "ул. Примерна 1", "designer": "", "date": "2026-12-04", "floor": "4", "lift": true, "notes": "" },
  "rooms": [
    {
      "id": "mxdqa7clhvso8",
      "name": "Кухня",
      "h": 2650,
      "open": false,
      "pts": [[0,0],[3620,0],[3620,2212],[2413,2212],[2413,2916],[0,2916]],
      "walls": [{ "len": 3620, "measured": true }],
      "wallNotes": ["", "Ниша: от ляво 400, ш 600, в 600, от пода 1000"],
      "items": [
        { "type": "window",   "wall": 0, "off": 1150, "w": 1400, "h": 1450, "z": 900, "note": "", "measured": true },
        { "type": "balcony",  "wall": 1, "off": 211,  "w": 2000, "h": 2200, "z": 900, "dw": 800, "ds": "L" },
        { "type": "door",     "wall": 4, "off": 1327, "w": 900,  "h": 2050, "z": 0, "hinge": "L" },
        { "type": "column",   "wall": 2, "off": 300,  "w": 400,  "h": 0,    "z": 0, "d": 300 },
        { "type": "radiator", "wall": 5, "off": 875,  "w": 1000, "h": 600,  "z": 150, "d": 100 },
        { "type": "water",    "wall": 0, "off": 1810, "w": 80,   "h": 80,   "z": 450 },
        { "type": "power",    "wall": 1, "off": 845,  "w": 80,   "h": 80,   "z": 1100 },
        { "type": "duct",     "wall": 3, "off": 900,  "w": 125,  "h": 125,  "z": 2300 }
      ],
      "notes": "",
      "dims": [{ "label": "над вратата до тавана", "v": 600 }]
    }
  ]
}
```

## Имена (за вноса в KRAFTPLAN)
- `project.title` – готово име на проекта: „Клиент – адрес“. KRAFTPLAN да го слага като име на проекта при внос (ако проектът е нов/празен), без да пита.
- `project.id` и `rooms[].id` (от 24.12.2026, v49) – постоянните вътрешни номера на обекта и на стаята в KRAFTSPACE. При повторно внасяне KRAFTPLAN по тях познава, че стаята е същата (и пита дали да я обнови). По-старите файлове ги нямат – тях KRAFTPLAN познава по име. `"v"` остава 1, защото само са добавени полета.
- `rooms[].name` – името на стаята от KRAFTSPACE („Кухня“, „Спалня Дороти“…) – да се ползва като име на стаята в KRAFTPLAN, без преименуване.
- `project.floor` – етаж: `""` (не е указан), `"-1"` сутерен, `"0"` партер, `"1"`…`"25"`, `"house"` къща; `project.lift` – има ли асансьор. За сведение (бележка на проекта).

## Правила (същите като в KRAFTPLAN)
- Всички размери са в **мм**, цели числа.
- `pts` – върховете на стаята. Стена `i` е от `pts[i]` до `pts[i+1]` (при затворена стая последната стена е от последната точка до `pts[0]`).
- Посоката е **по часовниковата стрелка** на екрана (y надолу) – `area(pts) >= 0` по формулата на KRAFTPLAN. Отвътре на стаята стената е вдясно, т.е. „от ляво“ = от `pts[i]`. `normalize()` в KRAFTPLAN не трябва да обръща нищо.
- `open: true` – отворена стая: `pts` има една точка повече от стените (N = pts.length − 1), както `P.room.open`.
- При затворена стая реалните размери може да не се затварят точно – последната стена в KRAFTPLAN поема разликата.
- `h` – височина на стаята (2600, ако не е мерена).
- `items` – елементи на стените с типовете от `ITEM` в KRAFTPLAN:
  - `off` – от началото на стената (`pts[wall]`) до **левия край** на елемента;
  - `w`, `h` – ширина и височина;
  - `z` – за прозорец, вратопрозорец, радиатор: от пода до **долния край** (парапет); за `water`, `power`, `duct`: от пода до **центъра** (както полето „От пода до центъра“);
  - `balcony`: `h` = горе (врата и прозорец наравно), `z` = парапет на прозореца, `dw` = ширина на вратата, `ds` = `L`/`R` – от коя страна е вратата;
  - `column`: `h: 0` = до тавана, `d` = колко е издадена;
  - `note` – бележка от обекта; `measured` – дали положението е мерено с ролетката (false = по рисунката).
- Елементи, които KRAFTPLAN няма (ниша, канал, друго), са записани като текст в `wallNotes[i]`.
- `dims` – свободни размери от плана (само за сведение).

## Внос в KRAFTPLAN (за сесията на KRAFTPLAN)
За всяка стая от `rooms`: нова стая (като `addRoom()`), `name` = `room.name`, и в `P.room`:
`h = room.h`, `pts = room.pts`, `open = room.open`, `shape = null`,
`items = room.items.map(it => itemDef(it.type, {wall: it.wall, off: it.off, w: it.w, h: it.h, z: it.z, d: it.d ?? 0, hinge: it.hinge ?? 'L', ...(it.type==='balcony' ? {dw: it.dw, ds: it.ds} : {})}))`.
`wallNotes` и `notes` – като бележка към стената/стаята, ако KRAFTPLAN има къде; иначе в бележка на проекта.
След това `normalize(); placeAll(); save();`.

## Икона на файла и отваряне с двоен клик (Windows) – за сесията на KRAFTPLAN
Когато KRAFTPLAN е инсталиран от Chrome като приложение на компютъра, Chrome може да го запише в Windows като програмата за `.kspace`. Тогава файловете показват иконата, а двоен клик отваря KRAFTPLAN и стаите се внасят направо.

1. Копирай `icons/kraftspace-512.png` от хранилището kraftspace в KRAFTPLAN (например `icons/kspace-file.png`).
2. В `manifest` на KRAFTPLAN добави:
```json
"file_handlers": [{
  "action": "./",
  "accept": { "application/x-kraftspace": [".kspace"] },
  "icons": [{ "src": "icons/kspace-file.png", "sizes": "512x512", "type": "image/png" }],
  "launch_type": "single-client"
}]
```
3. В KRAFTPLAN, при стартиране:
```js
if ('launchQueue' in window) launchQueue.setConsumer(async p => {
  for (const h of p.files || []) { const f = await h.getFile(); /* същият внос като от бутона „Внос от KRAFTSPACE“ */ }
});
```
4. На компютъра: махни KRAFTPLAN като приложение и го инсталирай отново, за да види Windows новия `manifest`. При първото отваряне на `.kspace` Chrome пита „Да отвори ли с KRAFTPLAN?“ → Разреши.

Само Windows / Mac / ChromeOS. На Android иконата на файла не може да се смени.

# Материалы и права

Ниже — загруженные исходные материалы ambientCG, лицензия [CC0 1.0](https://docs.ambientcg.com/license/). В сборку вшиты только уменьшенные и слегка выровненные по контрасту цветовые карты (albedo), не полные PBR-архивы:

- [Plaster 001](https://ambientcg.com/view?id=Plaster001) — штукатурка фасадов.
- [Wood Floor 044](https://ambientcg.com/view?id=WoodFloor044) — деревянные настилы и детали.
- [Paving Stones 131](https://ambientcg.com/view?id=PavingStones131) — каменные тротуары и набережная.

Асфальт и панорама неба — из предыдущего, отдельно сгенерированного набора игры. Публичные ссылки используются для атрибуции; игра не соединяется с ambientCG в рантайме.

## Обновление квартала Миры

- [Three.js, тег r160](https://github.com/mrdoob/three.js/tree/r160), MIT, © 2010–2023 three.js authors. Лицензия находится в [src/vendor/LICENSE-three.txt](src/vendor/LICENSE-three.txt) и включена в HTML. Локальные копии [three.min.js](https://github.com/mrdoob/three.js/blob/r160/build/three.min.js), [GLTFLoader.js](https://github.com/mrdoob/three.js/blob/r160/examples/jsm/loaders/GLTFLoader.js) и [BufferGeometryUtils.js](https://github.com/mrdoob/three.js/blob/r160/examples/jsm/utils/BufferGeometryUtils.js) сохранены без изменений. При сборке импорты и экспорты двух модулей преобразуются в локальные замыкания для открытия через file://.
- `src/assets/port-albedo.jpg` и `src/assets/port-sky.jpg` восстановлены из исходной сборки и совпадают по Git SHA с файлами репозитория в `adfdbaf`. Карты нормалей вычисляются локально из яркости этих материалов. Плитка лавки генерируется кодом.
- `src/assets/quay.glb` создан для этой игры скриптом `src/models.py`. Геометрия лиц, волос, одежды, рюкзака, обуви, частей рук и ног, рыбы и их расцветки заданы в исходнике. Анимация собирается в рантайме из отдельных сочленённых частей и обратной кинематики. Внешних анимационных клипов нет.
- Фасады, элементы обстановки, катер «Ласточка», гирлянды, озеленение, дальний берег, чайки, вывески и рисунок карты созданы программно на основе исходной сцены. Готовые модели персонажей, карты, логотипы и звук других игр не добавлялись.

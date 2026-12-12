const engine = 'https://github.com/AdaEngine/Ada';
const source = engine + '/blob/2c8b930e/';
const pr = number => engine + '/pull/' + number;
const doc = path => source + path;

export const highlights = [
  { id: 'terrain', title: 'Террейны', span: 7, motion: 'terrain', image: 'terrain', secondImage: 'valley', alt: 'Лесная тропа и вид на долину в тестовых сценах AdaEngine', text: 'Создавайте рельеф прямо в Ada Studio. Скульптинг, слои материалов и коллизии помогают собрать местность вокруг игрового уровня.', link: pr(210) },
  { id: 'light', title: 'Динамический свет', span: 5, motion: 'light', image: 'gi-on', alt: 'Сцена с отражённым цветным светом', text: 'Свет отражается от поверхностей и реагирует на изменения сцены. Подход в духе Lumen работает без запекания. Проверен на Windows с Vulkan.', link: doc('Sources/AdaEngine/AdaEngine.docc/Articles/3D/DynamicGlobalIllumination.md') },
  { id: 'playground', title: 'Ada Playground', span: 7, image: 'playground', alt: 'Открытый браузерный проект в Ada Playground', text: 'Создавайте 2D- и 3D-проекты, открывайте репозитории и запускайте Play в браузере. Встроенный AdaWebPlayer использует WebGPU.', link: doc('Editor/Documentation/StudioWeb.md') },
  { id: 'animation', title: 'Создание анимаций', span: 5, motion: 'animation', image: 'animation', secondImage: 'animation-key', alt: 'Таймлайн и ключевая поза Full Body IK в Ada Studio', text: 'Ставьте ключи на таймлайне, собирайте граф анимации и задавайте несколько целей для Full Body IK. Для старта есть готовый гуманоидный риг.', link: doc('Editor/Documentation/AnimationAuthoring.md') },
];

export const groups = [
  {
    id: 'rendering', title: 'Рендеринг и 3D', items: [
      { title: 'SAGA', span: 6, tone: 'blue', label: 'METAL / VULKAN / WEBGPU', text: 'Единый рендерер AdaEngine. Metal на устройствах Apple, Vulkan на Windows, Linux и Android, WebGPU в браузере. Шейдеры движка теперь используют WESL.', link: pr(214) },
      { title: '3D-рендеринг', span: 6, image: 'valley', alt: 'Лесистая долина в 3D-сцене AdaEngine', text: 'Физически корректные материалы, контактные тени, гибридные отражения, процедурное небо и объёмные облака. На совместимых GPU доступна интерактивная трассировка пути.', link: doc('Documentation/RenderingFoundation.md') },
      { title: 'Мешлеты', text: 'Геометрия разбивается на небольшие кластеры. GPU отбрасывает невидимые кластеры до отрисовки, сокращая работу на сложных сценах.', link: doc('Documentation/RenderingFoundation.md') },
      { title: 'LUT и цветовые кривые', text: 'Настраивайте цвет через LUT-текстуры и кривые Master RGB, R, G и B. Силу коррекции можно менять отдельно в Environment 3D.', link: doc('Documentation/ColorCorrection.md') },
      { title: 'Быстрее в Studio и Play', text: 'Обычные правки сцены обновляют вьюпорт на месте. Оптимизированы WebGPU Play, подготовка спрайтов, работа ECS и перерисовка Studio.', link: pr(235) },
      { title: 'Shader Graph', span: 6, image: 'materials', alt: 'Четыре тестовых материала Shader Graph на SAGA Vulkan', text: 'Собирайте материалы из узлов, переиспользуйте их в сценах и проверяйте результат в редакторе.', link: doc('Editor/Documentation/ShaderGraph.md') },
      { title: 'IR шейдеров и граф', span: 6, diagram: true, tone: 'violet', text: 'SAGA проверяет шейдеры в общем промежуточном представлении. Диагностический экспорт в Graphviz DOT позволяет увидеть точки входа, зависимости и ветвления. На схеме показан путь от исходника до бэкенда.', link: 'https://github.com/AdaEngine/SAGA/blob/0ec1175bc95feedeb6e77d1b02e94baf4545ae0f/Sources/SAGABackends/DOTCodeGenerator.swift' },
    ],
  },
  {
    id: 'studio', title: 'Инструменты Ada Studio', items: [
      { title: 'Булевы блоки (CSG)', tone: 'green', label: 'UNION / SUBTRACT', text: 'Соединяйте объёмы и вырезайте проёмы. Исходные формы остаются редактируемыми, а для результата можно создать коллизию.', link: pr(228) },
      { title: 'Твики', text: 'Соберите в панели Tweaks параметры проекта, которые часто меняете. Например, интенсивность света в сцене или значения из AdaScript.', link: pr(267) },
      { title: 'Movie Maker', tone: 'violet', label: 'PNG + WAV', text: 'Записывайте игровые камеры с фиксированным шагом. Выберите FPS, разрешение и длительность, а на выходе получите последовательность PNG и, при необходимости, WAV.', link: doc('Editor/Documentation/MovieMaker.md') },
      { title: 'Агентский режим', span: 6, image: 'agent', alt: 'Чат агента рядом с 3D-сценой в браузерной Studio', text: 'Передавайте агенту файлы и отмечайте детали в сцене. На десктопе Ada AI умеет подключать локальные MCP-серверы.', link: pr(238) },
      { title: 'Совместная работа', span: 6, image: 'collaboration', alt: 'Участники совместной сессии Ada Studio', text: 'Приглашайте гостей на просмотр сцены в Studio и Playground. Участники могут наблюдать за проектом и следовать за камерой другого участника.', link: pr(271) },
    ],
  },
  {
    id: 'ecosystem', title: 'Плагины, облако и платформы', items: [
      { title: 'Fab и Kimodo', text: 'Fab помогает найти и импортировать поддерживаемые 3D-ассеты. Kimodo генерирует движения персонажей через отдельное расширение для совместимой Windows-сборки с WSL 2 и NVIDIA CUDA.', link: pr(241), secondary: { label: 'Настройка Kimodo', url: doc('Editor/Documentation/AnimationAuthoring.md#generate-an-animation-with-kimodo-on-windows') } },
      { title: 'Ada Asset Store', text: 'Откройте магазин из меню проекта в Studio. В каталоге можно искать ассеты, смотреть карточки и скачивать подходящие материалы для проекта.', link: 'https://store.adaengine.org/' },
      { title: 'Ada Cloud', text: 'Публикуйте играбельные сборки, делитесь ссылками и используйте облачный аккаунт для проектов и совместных сессий.', link: 'https://adaengine.org/pricing/' },
      { title: 'AdaScript', span: 6, tone: 'blue', label: '@system   @query   @test', text: 'Пишите модули, системы ECS и запросы прямо в скрипте. События интерфейса можно связывать с обработчиками AdaScript, а тесты запускать в Studio и через CLI.', link: pr(244) },
      { title: 'Android', span: 6, text: 'Ada Studio Mobile для Android открывает, редактирует и запускает AdaScript-проекты. Десктопная Studio может экспортировать Android-сборки при настроенном SDK.', link: doc('Editor/Documentation/Android.md') },
      { title: 'Windows и Linux', span: 6, text: 'Windows получает самостоятельную сборку Studio с нативным перетаскиванием файлов. На Linux движок и Studio Standalone используют X11 или XWayland и SAGA Vulkan.', link: doc('Documentation/Linux.md'), secondary: { label: 'Сборка под Windows', url: doc('Editor/README.md#windows') } },
      { title: 'Ещё в 1.1.0', span: 6, text: 'Box3D и Recast для 3D-физики и навигации, декали, Spine 2D, клипы Aseprite, редактор Particle FX и камера с целочисленным масштабированием.', link: source + 'CHANGELOG.md' },
    ],
  },
];

export const releaseLinks = [
  { label: 'Изменения движка', url: doc('CHANGELOG.md') },
  { label: 'Изменения Studio', url: doc('Editor/CHANGELOG.md') },
  { label: 'Перенос шейдеров на WESL', url: doc('Sources/AdaEngine/AdaEngine.docc/Articles/Developers/WESLShaders.md') },
];

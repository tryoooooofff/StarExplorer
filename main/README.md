# 星航纪元 · STARWAKE

可运行的单人 3D 探索游戏原型。浏览器运行 TypeScript + Three.js，Next.js App Router 提供站点、同源转发和数据库桥。在线游戏规则由 Tokio / Axum 服务执行。**不是把 Rust 样例放在网页上**：点击「开始航行」就能实际驾驶、探测、着陆和建造。

## 1. 项目结构

```text
server/
  Cargo.toml, Cargo.lock, build.sh
  src/main.rs       Axum WebSocket、Tokio 会话、单写者租约、二进制存档管道
  src/protocol.rs   帧编解码、存档格式、跨模块测试
  src/sim.rs        装备、研发、飞行、生存、地表经济和降落规则
  src/world.rs      两级开普勒轨道、环境判定、局部重力
  src/offline.rs    同一套核心的 wasm32 ABI
  bin/starwake      Linux x86-64 原生发布产物
src/
  instrumentation.ts, server/bridge.ts    启动本地子进程、按驾驶员串行化持久化
  db/index.ts, db/schema.ts               Drizzle PostgreSQL 客户端、pilots 表
  game/wire.ts        小端 DataView 读写与消息类型
  game/client.ts      UI 状态机、输入采样、WebSocket、设置和音效
  game/local.worker.ts  本地 Rust/WASM 会话
  game/catalog.ts     显示目录、价格与研发预测
  three/
    stage.ts, software.ts        渲染调度、手势与无 WebGL 的简化显示
    hangar.ts, ship.ts           整备库相机、几何模型和改装锚点
    forge.ts, bake.ts            几何合批、船体 GLSL、接触阴影图
    flight.ts, cockpit.ts        驾驶舱、轨道物体、同场景下降
    globe.ts, dust.ts            行星 LOD、散射与星空着色器、实例星尘
    terrain.worker.ts            噪声纹理、非均匀网格、可转移数组
    surface.ts, buildings.ts     地形、实例化植被/建筑、拾取与预览
  ui/                Game、Hangar、Parts、Research、StarMap、FlightUI、Dialogs
  app/               页面、字体、CSS、健康检查
public/space/        远景、字体、首帧预览、授权和 core.wasm
art/                 可复现的背景合成、字体裁切和模型首帧渲染
tests/               WebSocket、Playwright 端到端测试
docs/architecture.md 完整协议、并发与性能说明
```

## 2. 二进制协议

同源 `ws(s)://<站点>/orbit`，一条二进制 WebSocket 消息为一帧；4 B 头部为 `u8 opcode | u8 version=1 | u16 seqLE`。飞行时 `0x02` 输入 12 B、`0x81` 遥测 72 B，均以 20 Hz 为上限（指令触发的即时回包另计）。网络帧不使用 JSON。详见 **[字段偏移、Opcode、状态机与性能说明](docs/architecture.md)**。

| 方向 | 消息 |
|---|---|
| 浏览器 → Rust | `01` 建立会话、`02` 操纵、`03` 指令、`04` 呼号、`05` 星历查询 |
| Rust → 浏览器 | `81` 遥测、`82` 档案和属性、`83` 事件、`84` 行星星历、`85` 恒星星历 |

## 3. 本地运行

- Node.js 22、npm、PostgreSQL 和可启动子进程的 Node 服务环境。`drizzle.config.ts` 与应用均从环境变量或根目录 `.env` 的 `DATABASE_URL` 读取数据库连接。预先创建该数据库，勿提交 `.env`。
- 完整构建需要 Rust 1.90+、Cargo、系统链接器与 `wasm32-unknown-unknown` 标准库。项目带 Linux x86-64 构建产物；其他平台、更换 CPU 架构或修改 Rust 后请重编译。

```sh
npm ci
rustup target add wasm32-unknown-unknown
sh server/build.sh
npx drizzle-kit push
npm run dev
```

生产部署用 `npm run build` 后 `npm run start`，浏览器打开 `http://localhost:3000`。Next 的 instrumentation 自动启动 `./server/bin/starwake`，无需再开一个终端。反向代理需允许 `/orbit` 的 HTTP/1.1 Upgrade。Rust 默认仅监听回环地址 `127.0.0.1:47852`，一个运行实例使用一个网络命名空间；外部访问仅开放 Next 端口。可以用 `STARWAKE_BIN` 指定另一份可执行文件。

单独执行 `cargo run --release --manifest-path server/Cargo.toml` 时使用**进程内临时存档**，供调试 WebSocket 用；不要和自动启动的进程抢占同一端口。若自行管理进程，可用 `STARWAKE_EXTERNAL=1` 禁用自动启动。正式存档需使用默认的 Next + Rust + Drizzle 组合。

## 4. 首次体验流程

1. 整备库拖拽旋转、滚轮或双指缩放、`R` 复位。点击发光锚点或「飞船改装」查看详细面板。初始框架支持一个可选内舱，升级后可装双引擎。
2. 研发中心直接选理论、材料与时间。5 秒即可做一次基础实验；在引擎库将结果装入主挂点。实验结算基于服务端时钟，期间可以离开研发页面。
3. 「开始航行」进入地球近轨。按 `F` 探测并等待回传。可居住时按住 `W` 手动向下推进，或者按 `G` 开启辅助降落。`S` 或空格可接管制动，不用等待过场。
4. 地表选中工厂、实验室或采矿区，再点选空网格。拖拽旋转视角、滚轮或双指缩放；再次点击设施类型可退出放置。点击「起飞」可继续探索。
5. `M` 打开星图，依次选择星系、恒星系和行星，设为目标。`Esc` 关闭面板或暂停，可返回整备库。

| 飞行操纵 | 键位 |
|---|---|
| 推进、减速、超推、制动 | `W`、`S`、`Shift`、`Space` |
| 俯仰、偏航 | `↑ ↓`、`A D` / `← →`，也可拖动屏幕 |
| 滚转、重新对准星球 | `Q E`、`R` |
| 探测、降落辅助、休眠/唤醒 | `F`、`G`、`C`（需安装休眠仓） |

账号是浏览器随机凭据，不是第三方登录。在线存档保存呼号、资产、装备、研发、已探测星球和基地；重连从整备库开始，不回放未完成的飞行。若 WebSocket 不可用，Worker 会读取最近的本地镜像并运行同源 Rust/WASM。**本地分支不会覆盖服务器存档**。设置和设备凭据存于浏览器，清空网站数据会失去访问凭据。

## 5. 验证与资产

```sh
cargo test --manifest-path server/Cargo.toml --locked --release
npx next typegen
npm exec tsc -- --noEmit --pretty false
npm run lint
npm run build
```

应用运行时可进一步执行 `node tests/socket.cjs`。`node tests/playthrough.cjs` 支持参数 `menu`、`sizes`、`controls`、`research`、`offline` 或 `flight`，在 `checks/` 输出临时截图。默认地址 `http://127.0.0.1:3000`，可分别用 `ORBIT` 和 `BASE` 覆盖测试目标；在其他平台用 `BROWSER_PATH` 指向 Chromium。

背景来自开放许可天文数据的重新投影、噪声、调色和散射合成。它不替代实际可操控的三维飞船与可降落行星。`art/orbit.py` 需要 Python、NumPy、SciPy 和 Pillow；`art/font.py` 需要 fonttools、brotli。`node art/render.cjs` 从当前船体的同一 WebGL 模型生成透明首帧。正常运行无需重新生成素材，详见 [授权信息](public/space/credits.txt)。
